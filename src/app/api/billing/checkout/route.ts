import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getLegalSettings } from "@/lib/legal";
import { effectivePriceCents, getPlanById, priceFor } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import {
  MercadoPagoApiError,
  mercadopagoCheckoutUrl,
  mercadopagoConfig,
  mercadopagoCreateSubscription,
  mercadopagoGetPreapproval,
  mercadopagoProvider,
} from "@/lib/mercadopago";
import { normalizeReferralCode } from "@/lib/referral";
import { ReferralLinkError, getLinkedReferral, linkReferralCode } from "@/lib/referral-link";
import { resolveSiteUrl } from "@/lib/site";

const bodySchema = z.object({
  planId: z.string().trim().min(1).max(64),
  interval: z.enum(["month", "year"]),
  referralCode: z.string().max(20).optional().default(""),
});

/** Janela em que uma intenção pendente é reutilizada em vez de criar outra assinatura. */
const pendingReuseWindowMs = 24 * 60 * 60 * 1000;

function logProviderError(context: string, error: unknown, supportId?: string) {
  if (error instanceof MercadoPagoApiError) {
    console.error(context, { status: error.status, code: error.code, requestId: error.requestId, supportId });
  } else {
    console.error(context, error instanceof Error ? error.message : supportId ?? undefined);
  }
}

/** Em produção, o retorno ao site precisa ser uma URL pública HTTPS válida. */
function publicSiteUrlValid(siteUrl: string): boolean {
  try {
    const url = new URL(siteUrl);
    if (process.env.NODE_ENV === "production") {
      return url.protocol === "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1";
    }
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Inicia o checkout de um plano pago. Com o Mercado Pago configurado, cria uma
 * assinatura (preapproval) pendente e devolve o `init_point` para o comprador
 * escolher o meio de pagamento e autorizar a cobrança no provedor.
 */
export async function POST(request: NextRequest) {
  if (process.env.FREEMIUM_PREVIEW_ENABLED !== "true") {
    return NextResponse.json({ error: "Catálogo de planos indisponível." }, { status: 404 });
  }

  // Contas com assinatura vencida ou pendente precisam iniciar o checkout para
  // renovar; apenas a conta suspensa fica fora.
  const user = await getSessionUser({ allowRestricted: true });
  if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
  if (user.accessOverride === "blocked") {
    return NextResponse.json({ error: "Conta suspensa. Fale com o suporte antes de assinar." }, { status: 403 });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const plan = await getPlanById(parsed.data.planId);
  if (!plan || plan.status !== "active" || plan.isDefault) {
    return NextResponse.json({ error: "Plano indisponível." }, { status: 404 });
  }
  const price = priceFor(plan, parsed.data.interval);
  if (!price) return NextResponse.json({ error: "Período indisponível para este plano." }, { status: 400 });
  const amountCents = effectivePriceCents(price);
  if (amountCents <= 0) return NextResponse.json({ error: "Período sem preço configurado." }, { status: 400 });

  const config = await mercadopagoConfig();
  if (!config) {
    return NextResponse.json({ error: "O pagamento ainda não está configurado." }, { status: 503 });
  }

  const siteUrl = resolveSiteUrl(await getLegalSettings());
  if (!publicSiteUrlValid(siteUrl)) {
    return NextResponse.json(
      { error: "O pagamento ainda não está configurado corretamente. Avise o suporte." },
      { status: 503 },
    );
  }

  const activeSubscription = await prisma.billingSubscription.findFirst({
    where: {
      email: user.email,
      provider: mercadopagoProvider,
      status: { in: ["active", "canceled", "past_due"] },
      paidUntil: { gt: new Date() },
    },
    select: { id: true },
  });
  if (activeSubscription) {
    return NextResponse.json({ error: "Você já tem uma assinatura ativa." }, { status: 409 });
  }

  const linkedReferral = await getLinkedReferral(user.id);
  let referralCode = linkedReferral?.code ?? "";
  if (!linkedReferral && parsed.data.referralCode.trim()) {
    try {
      const linked = await linkReferralCode({ userId: user.id, code: parsed.data.referralCode });
      referralCode = linked.code;
    } catch (error) {
      if (error instanceof ReferralLinkError) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      throw error;
    }
  }

  const recentIntent = await prisma.billingIntent.findFirst({
    where: {
      userId: user.id,
      planId: plan.id,
      interval: parsed.data.interval,
      provider: mercadopagoProvider,
      consumedAt: null,
      externalId: { not: "" },
      createdAt: { gte: new Date(Date.now() - pendingReuseWindowMs) },
    },
    orderBy: { createdAt: "desc" },
    select: { externalId: true, referralCode: true },
  });
  if (recentIntent && normalizeReferralCode(recentIntent.referralCode) === referralCode) {
    try {
      const preapproval = await mercadopagoGetPreapproval(recentIntent.externalId, config.accessToken);
      const reusedUrl = mercadopagoCheckoutUrl(preapproval);
      if (preapproval.status === "pending" && reusedUrl) {
        return NextResponse.json({ checkoutUrl: reusedUrl, provider: mercadopagoProvider });
      }
      if (preapproval.status === "authorized") {
        return NextResponse.json(
          { error: "Sua assinatura já foi autorizada no Mercado Pago. Aguarde a confirmação do pagamento." },
          { status: 409 },
        );
      }
    } catch (error) {
      logProviderError("Falha ao consultar assinatura pendente no Mercado Pago.", error);
    }
  }

  const intent = await prisma.billingIntent.create({
    data: {
      userId: user.id,
      planId: plan.id,
      interval: parsed.data.interval,
      referralCode,
      provider: mercadopagoProvider,
    },
  });

  try {
    const checkout = await mercadopagoCreateSubscription(
      {
        planName: plan.name,
        amountCents,
        interval: parsed.data.interval,
        externalReference: intent.id,
        payerEmail: user.email,
        backUrl: `${siteUrl}/app?tab=conta&section=planos`,
      },
      config.accessToken,
    );
    await prisma.billingIntent.update({ where: { id: intent.id }, data: { externalId: checkout.id } });
    return NextResponse.json({ checkoutUrl: checkout.checkoutUrl, provider: mercadopagoProvider });
  } catch (error) {
    await prisma.billingIntent.delete({ where: { id: intent.id } }).catch(() => undefined);
    const supportId = randomUUID();
    logProviderError("Falha ao criar assinatura no Mercado Pago.", error, supportId);
    return NextResponse.json(
      { error: `Não foi possível iniciar o pagamento. Código de suporte: ${supportId}` },
      { status: 502 },
    );
  }
}
