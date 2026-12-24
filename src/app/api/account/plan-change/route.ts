import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getUserEntitlements } from "@/lib/entitlements";
import { classifyPlanChange } from "@/lib/plan-change";
import { effectivePriceCents, getPublicPlans, priceFor } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import {
  MercadoPagoApiError,
  mercadopagoConfig,
  mercadopagoGetPreapproval,
  mercadopagoProvider,
  mercadopagoUpdatePreapproval,
} from "@/lib/mercadopago";

const bodySchema = z.object({
  targetPlanId: z.string().trim().min(1).max(64),
});

const activePaidStatuses = ["active", "canceled", "past_due"] as const;

function providerFailure(error: unknown) {
  const supportId = randomUUID();
  if (error instanceof MercadoPagoApiError) {
    console.error("Falha ao alterar a assinatura no Mercado Pago.", {
      status: error.status,
      code: error.code,
      requestId: error.requestId,
      supportId,
    });
  } else {
    console.error("Falha ao alterar a assinatura no Mercado Pago.", {
      message: error instanceof Error ? error.message : undefined,
      supportId,
    });
  }
  return NextResponse.json(
    { error: `Não foi possível concluir a mudança de plano. Código de suporte: ${supportId}` },
    { status: 502 },
  );
}

/**
 * Upgrade/downgrade de quem já assina, sem abrir um novo checkout:
 * - entre planos pagos, mantém a mesma assinatura e a periodicidade, altera
 *   só o valor cobrado a partir da próxima renovação e guarda o plano
 *   agendado para o webhook aplicar na cobrança correspondente;
 * - para o plano gratuito, cancela as cobranças futuras no provedor e mantém
 *   o acesso pago até o fim do período já pago.
 */
export async function POST(request: NextRequest) {
  if (process.env.FREEMIUM_PREVIEW_ENABLED !== "true") {
    return NextResponse.json({ error: "Catálogo de planos indisponível." }, { status: 404 });
  }

  const user = await getSessionUser({ allowRestricted: true });
  if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
  if (user.accessOverride === "blocked") {
    return NextResponse.json({ error: "Conta suspensa. Fale com o suporte." }, { status: 403 });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const plans = await getPublicPlans();
  const targetPlan = plans.find((plan) => plan.id === parsed.data.targetPlanId) ?? null;
  if (!targetPlan) return NextResponse.json({ error: "Plano indisponível." }, { status: 404 });

  const now = new Date();
  const [entitlements, subscription] = await Promise.all([
    getUserEntitlements(user),
    prisma.billingSubscription.findFirst({
      where: {
        email: user.email,
        provider: mercadopagoProvider,
        status: { in: [...activePaidStatuses] },
        paidUntil: { gt: now },
      },
      orderBy: { paidUntil: "desc" },
      select: {
        id: true,
        planId: true,
        planSnapshotInterval: true,
        providerStatus: true,
        paidUntil: true,
        pendingPlanId: true,
      },
    }),
  ]);

  const currentPlan =
    plans.find((plan) => plan.id === subscription?.planId) ??
    plans.find((plan) => plan.slug === entitlements.plan.slug) ??
    entitlements.plan;
  const kind = classifyPlanChange({
    plans,
    currentPlan,
    targetPlan,
    hasActiveSubscription: Boolean(subscription),
  });

  if (kind === "same") return NextResponse.json({ error: "Você já está neste plano." }, { status: 409 });
  if (kind === "invalid") {
    return NextResponse.json({ error: "Mudança de plano indisponível para esta assinatura." }, { status: 400 });
  }
  if (kind === "subscribe" || !subscription) {
    return NextResponse.json(
      { error: "Use o botão de assinar para começar um plano pago." },
      { status: 409 },
    );
  }

  const config = await mercadopagoConfig();
  if (!config) return NextResponse.json({ error: "O pagamento ainda não está configurado." }, { status: 503 });

  const prefix = `${mercadopagoProvider}:`;
  const preapprovalId = subscription.id.startsWith(prefix) ? subscription.id.slice(prefix.length) : "";
  if (!preapprovalId) {
    return NextResponse.json({ error: "Assinatura sem vínculo com o provedor. Fale com o suporte." }, { status: 409 });
  }

  const interval = subscription.planSnapshotInterval === "year" ? "year" : "month";
  const paidUntil = subscription.paidUntil;

  if (kind === "to_free") {
    const alreadyScheduled =
      subscription.pendingPlanId === targetPlan.id || subscription.providerStatus === "cancelled";
    if (!alreadyScheduled) {
      try {
        await mercadopagoUpdatePreapproval(preapprovalId, config.accessToken, { status: "cancelled" });
      } catch (error) {
        return providerFailure(error);
      }
    }
    await prisma.billingSubscription.update({
      where: { id: subscription.id },
      data: {
        pendingPlanId: targetPlan.id,
        pendingPlanInterval: interval,
        pendingPlanPriceCents: 0,
        pendingEffectiveAt: paidUntil,
      },
    });
    return NextResponse.json(
      {
        ok: true,
        action: "to_free",
        targetPlanId: targetPlan.id,
        effectiveAt: paidUntil?.toISOString() ?? null,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (subscription.providerStatus === "cancelled") {
    return NextResponse.json(
      { error: "Esta assinatura foi cancelada no Mercado Pago. Assine novamente para voltar a um plano pago." },
      { status: 409 },
    );
  }
  if (subscription.providerStatus === "paused") {
    return NextResponse.json(
      { error: "Assinatura pausada não pode ser alterada agora. Reative pelo portal do Mercado Pago e tente novamente." },
      { status: 409 },
    );
  }

  const price = priceFor(targetPlan, interval);
  const amountCents = price ? effectivePriceCents(price) : 0;
  if (!price || amountCents <= 0) {
    return NextResponse.json({ error: "Período indisponível para este plano." }, { status: 400 });
  }

  try {
    await mercadopagoUpdatePreapproval(preapprovalId, config.accessToken, { transactionAmountCents: amountCents });
  } catch (error) {
    return providerFailure(error);
  }

  let effectiveAt: Date | null = paidUntil;
  try {
    const preapproval = await mercadopagoGetPreapproval(preapprovalId, config.accessToken);
    const nextPayment = preapproval.next_payment_date ? new Date(preapproval.next_payment_date) : null;
    if (nextPayment && !Number.isNaN(nextPayment.getTime())) effectiveAt = nextPayment;
  } catch (error) {
    if (error instanceof MercadoPagoApiError) {
      console.error("Falha ao consultar a próxima cobrança após a troca de plano.", {
        status: error.status,
        code: error.code,
        requestId: error.requestId,
      });
    }
  }

  try {
    await prisma.billingSubscription.update({
      where: { id: subscription.id },
      data: {
        pendingPlanId: targetPlan.id,
        pendingPlanInterval: interval,
        pendingPlanPriceCents: amountCents,
        pendingEffectiveAt: effectiveAt,
      },
    });
  } catch (error) {
    console.error("Valor alterado no Mercado Pago, mas a mudança não foi agendada localmente.", {
      message: error instanceof Error ? error.message : undefined,
    });
    return NextResponse.json(
      { error: "A cobrança foi ajustada no Mercado Pago, mas não conseguimos agendar a troca. Fale com o suporte." },
      { status: 502 },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      action: kind,
      targetPlanId: targetPlan.id,
      interval,
      amountCents,
      effectiveAt: effectiveAt?.toISOString() ?? null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
