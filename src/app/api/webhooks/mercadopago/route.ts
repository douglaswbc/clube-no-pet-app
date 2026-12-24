import { NextRequest, NextResponse } from "next/server";
import { deliverAccountCode } from "@/lib/account-email-code";
import { syncBillingSubscription } from "@/lib/billing-sync";
import { prisma } from "@/lib/prisma";
import {
  mercadopagoConfig,
  mercadopagoGetAuthorizedPayment,
  mercadopagoGetPayment,
  mercadopagoGetPreapproval,
  mercadopagoPaymentSnapshot,
  mercadopagoPreapprovalId,
  mercadopagoProvider,
  mercadopagoSignatureValid,
  mercadopagoSubscriptionSnapshot,
} from "@/lib/mercadopago";
import { qualifyReferralForIntent, reverseReferralForPayment } from "@/lib/referral";
import { qualifyPartnerCommissionForIntent, reversePartnerCommissionForPayment } from "@/lib/referral-link";
import type { BillingSnapshot } from "@/lib/billing-sync";

const maxBytes = 64 * 1024;

/**
 * Webhook de Assinaturas do Mercado Pago.
 *
 * A notificação é apenas um sinal: o recurso é reconsultado na API antes de
 * liberar acesso. A assinatura HMAC usa o secret de Webhooks e o manifesto
 * `id:[data.id];request-id:[x-request-id];ts:[ts];`.
 */
export async function POST(request: NextRequest) {
  const config = await mercadopagoConfig();
  if (!config) return NextResponse.json({ error: "Webhook ainda não configurado." }, { status: 503 });

  const url = new URL(request.url);
  const dataId = url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "";
  const requestId = request.headers.get("x-request-id");
  const signature = request.headers.get("x-signature");
  if (!mercadopagoSignatureValid({ dataId, requestId, signature, secret: config.webhookSecret })) {
    return NextResponse.json({ error: "Assinatura inválida." }, { status: 401 });
  }

  if (Number(request.headers.get("content-length")) > maxBytes) {
    return NextResponse.json({ error: "Notificação muito grande." }, { status: 413 });
  }
  const contents = await request.text();
  if (Buffer.byteLength(contents) > maxBytes) {
    return NextResponse.json({ error: "Notificação muito grande." }, { status: 413 });
  }
  let body: { id?: string | number; type?: string; action?: string; data?: { id?: string | number } };
  try {
    body = JSON.parse(contents) as typeof body;
  } catch {
    return NextResponse.json({ error: "Notificação inválida." }, { status: 400 });
  }

  const topic = String(body.type ?? url.searchParams.get("type") ?? url.searchParams.get("topic") ?? "");
  const resourceId = String(body.data?.id ?? dataId);
  if (!resourceId) return NextResponse.json({ status: "ignored" });

  let snapshot: BillingSnapshot | null = null;
  let preapprovalId = "";
  let externalHint = "";
  try {
    if (topic === "subscription_preapproval") {
      const preapproval = await mercadopagoGetPreapproval(resourceId, config.accessToken);
      preapprovalId = preapproval.id;
      externalHint = preapproval.external_reference ?? "";
      snapshot = mercadopagoSubscriptionSnapshot(preapproval);
    } else if (topic === "subscription_authorized_payment") {
      const authorized = await mercadopagoGetAuthorizedPayment(resourceId, config.accessToken);
      preapprovalId = authorized.preapproval_id ?? "";
      if (preapprovalId && authorized.payment?.id) {
        const [preapproval, payment] = await Promise.all([
          mercadopagoGetPreapproval(preapprovalId, config.accessToken),
          mercadopagoGetPayment(String(authorized.payment.id), config.accessToken),
        ]);
        externalHint = preapproval.external_reference ?? "";
        snapshot = mercadopagoPaymentSnapshot({ payment, preapproval });
      }
    } else if (topic === "payment") {
      const payment = await mercadopagoGetPayment(resourceId, config.accessToken);
      externalHint = payment.external_reference ?? "";
      preapprovalId = mercadopagoPreapprovalId(payment);
      const preapproval = preapprovalId
        ? await mercadopagoGetPreapproval(preapprovalId, config.accessToken)
        : null;
      if (preapproval?.external_reference) externalHint = preapproval.external_reference;
      snapshot = mercadopagoPaymentSnapshot({ payment, preapproval });
    }
  } catch (error) {
    console.error(`Falha ao consultar ${topic} no Mercado Pago.`, error instanceof Error ? error.message : undefined);
    return NextResponse.json({ error: "Não foi possível consultar a notificação." }, { status: 502 });
  }

  if (!snapshot) return NextResponse.json({ status: "ignored" });

  const intent = externalHint
    ? await prisma.billingIntent.findUnique({ where: { id: externalHint } })
    : preapprovalId
      ? await prisma.billingIntent.findFirst({ where: { provider: mercadopagoProvider, externalId: preapprovalId } })
      : null;
  if (!intent) return NextResponse.json({ status: "ignored" });

  // Mantém o vínculo estável mesmo quando o pagamento não informa o preapproval.
  if (!snapshot.id && intent.externalId) snapshot.id = intent.externalId;
  if (!snapshot.id) return NextResponse.json({ status: "ignored" });

  const plan = await prisma.plan.findUnique({ where: { id: intent.planId }, select: { id: true, name: true } });
  const eventId = `${mercadopagoProvider}:${String(body.id ?? `${topic}:${resourceId}`)}`;

  let updated: string;
  try {
    updated = await syncBillingSubscription(
      mercadopagoProvider,
      eventId,
      topic || body.action || "notification",
      { ...snapshot, productId: mercadopagoProvider },
      "",
      plan ? { planId: plan.id, interval: intent.interval, planName: plan.name } : undefined,
    );
  } catch (error) {
    const detail = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    console.error("Falha ao registrar notificação do Mercado Pago.", detail);
    return NextResponse.json({ error: "Não foi possível registrar a notificação." }, { status: 500 });
  }

  if (updated === "processed" && snapshot.payment) {
    if (snapshot.payment.status === "approved") {
      await prisma.billingIntent.update({ where: { id: intent.id }, data: { consumedAt: new Date() } }).catch(() => undefined);
      await qualifyReferralForIntent(intent.id, snapshot.payment.id).catch((error) => {
        console.error("Falha ao recompensar indicação.", error instanceof Error ? error.message : undefined);
      });
      await qualifyPartnerCommissionForIntent(intent.id, snapshot.payment.id, snapshot.offerAmountCents).catch((error) => {
        console.error("Falha ao registrar comissão do parceiro.", error instanceof Error ? error.message : undefined);
      });
      if (snapshot.email) {
        try {
          await deliverAccountCode(snapshot.email, "activation", "purchase");
        } catch {
          console.error("Falha ao enviar código após a compra.");
          return NextResponse.json({ error: "Cobrança registrada. O envio do código precisa ser tentado novamente." }, { status: 503 });
        }
      }
    } else if (snapshot.payment.status === "refunded" || snapshot.payment.status === "charged_back") {
      await reverseReferralForPayment(snapshot.payment.id).catch((error) => {
        console.error("Falha ao reverter indicação.", error instanceof Error ? error.message : undefined);
      });
      await reversePartnerCommissionForPayment(snapshot.payment.id).catch((error) => {
        console.error("Falha ao reverter comissão do parceiro.", error instanceof Error ? error.message : undefined);
      });
    }
  }

  return NextResponse.json({ status: updated });
}
