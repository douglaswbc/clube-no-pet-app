import { createHmac, timingSafeEqual } from "node:crypto";
import { getIntegrationValues } from "@/lib/integration-credentials";
import type { BillingSnapshot } from "@/lib/billing-sync";

/**
 * Integração com Assinaturas do Mercado Pago.
 *
 * - Credenciais vêm do painel administrativo (cifradas) ou do ambiente.
 * - As notificações são validadas pelo secret de Webhooks (`x-signature`),
 *   nunca pelo Access Token, e o recurso é reconsultado na API antes de
 *   liberar acesso (a notificação é apenas um sinal).
 * - Nenhum token é registrado em log ou devolvido por API.
 */
export const mercadopagoProvider = "mercadopago";
export const mercadopagoWebhookPath = "/api/webhooks/mercadopago";
export const mercadopagoApiBase = "https://api.mercadopago.com";

export interface MercadoPagoConfig {
  accessToken: string;
  publicKey: string;
  webhookSecret: string;
}

export async function mercadopagoConfig(): Promise<MercadoPagoConfig | null> {
  const values = await getIntegrationValues([
    "mercadopago.enabled",
    "mercadopago.accessToken",
    "mercadopago.publicKey",
    "mercadopago.webhookSecret",
  ]);
  if (values["mercadopago.enabled"] !== "true") return null;
  const accessToken = values["mercadopago.accessToken"]?.trim();
  if (!accessToken) return null;
  return {
    accessToken,
    publicKey: values["mercadopago.publicKey"]?.trim() ?? "",
    webhookSecret: values["mercadopago.webhookSecret"]?.trim() ?? "",
  };
}

export async function mercadopagoConfigured() {
  return (await mercadopagoConfig()) !== null;
}

/**
 * Valida a assinatura de uma notificação de Webhooks.
 * Manifesto documentado: `id:[data.id];request-id:[x-request-id];ts:[ts];`
 * com HMAC-SHA256 usando o secret de Webhooks.
 */
export function mercadopagoSignatureValid({
  dataId,
  requestId,
  signature,
  secret,
}: {
  dataId: string;
  requestId: string | null;
  signature: string | null;
  secret: string;
}): boolean {
  if (!dataId || !requestId || !signature || !secret) return false;
  const parts: Record<string, string> = {};
  for (const chunk of signature.split(",")) {
    const separator = chunk.indexOf("=");
    if (separator < 0) continue;
    parts[chunk.slice(0, separator).trim()] = chunk.slice(separator + 1).trim();
  }
  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");
  const expectedBuffer = Buffer.from(expected, "utf8");
  const receivedBuffer = Buffer.from(v1, "utf8");
  return expectedBuffer.length === receivedBuffer.length && timingSafeEqual(expectedBuffer, receivedBuffer);
}

function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function validEmail(value: string | null | undefined): string | null {
  const email = value?.trim().toLowerCase();
  return email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254 ? email : null;
}

export interface MercadoPagoPreapproval {
  id: string;
  status?: string | null;
  payer_email?: string | null;
  external_reference?: string | null;
  date_created?: string | null;
  last_modified?: string | null;
  next_payment_date?: string | null;
  init_point?: string | null;
  sandbox_init_point?: string | null;
  auto_recurring?: {
    transaction_amount?: number | null;
    currency_id?: string | null;
    frequency?: number | null;
    frequency_type?: string | null;
    end_date?: string | null;
  } | null;
}

export interface MercadoPagoPayment {
  id: string | number;
  status?: string | null;
  status_detail?: string | null;
  transaction_amount?: number | null;
  currency_id?: string | null;
  date_approved?: string | null;
  date_created?: string | null;
  external_reference?: string | null;
  preapproval_id?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface MercadoPagoAuthorizedPayment {
  id: string | number;
  preapproval_id?: string | null;
  status?: string | null;
  transaction_amount?: number | null;
  currency_id?: string | null;
  debit_date?: string | null;
  next_payment_date?: string | null;
  payment?: { id?: string | number | null; status?: string | null } | null;
}

const subscriptionStatuses: Record<string, "pending" | "authorized" | "paused" | "cancelled"> = {
  pending: "pending",
  authorized: "authorized",
  paused: "paused",
  cancelled: "cancelled",
  canceled: "cancelled",
};

/** Estado da assinatura (preapproval), sem cobrança associada. */
export function mercadopagoSubscriptionSnapshot(preapproval: MercadoPagoPreapproval): BillingSnapshot | null {
  const updatedAt = parseDate(preapproval.last_modified) ?? parseDate(preapproval.date_created);
  if (!updatedAt) return null;
  return {
    id: preapproval.id,
    email: validEmail(preapproval.payer_email),
    providerStatus: subscriptionStatuses[preapproval.status ?? ""] ?? null,
    providerUpdatedAt: updatedAt,
    payment: null,
  };
}

/**
 * Cobrança de uma assinatura. `paidUntil` vem da próxima cobrança do
 * preapproval; sem ela, o período não é liberado.
 */
export function mercadopagoPaymentSnapshot({
  payment,
  preapproval,
}: {
  payment: MercadoPagoPayment;
  preapproval?: MercadoPagoPreapproval | null;
}): BillingSnapshot | null {
  const status = payment.status ?? "";
  const mapped = status === "approved" ? "approved" : status === "refunded" ? "refunded" : status === "charged_back" ? "charged_back" : null;
  if (!mapped) return null;
  const updatedAt = parseDate(payment.date_approved) ?? parseDate(payment.date_created);
  if (!updatedAt) return null;
  const paidUntil = mapped === "approved" ? parseDate(preapproval?.next_payment_date) : null;
  return {
    id: preapproval?.id ?? payment.preapproval_id ?? String(payment.external_reference ?? ""),
    email: validEmail(preapproval?.payer_email),
    providerStatus: null,
    providerUpdatedAt: updatedAt,
    offerAmountCents:
      payment.currency_id === "BRL" && typeof payment.transaction_amount === "number"
        ? Math.round(payment.transaction_amount * 100)
        : undefined,
    payment: {
      id: String(payment.id),
      status: mapped,
      periodAt: updatedAt,
      updatedAt,
      paidUntil,
    },
  };
}

/** ID do preapproval embutido no pagamento, quando o provedor informa. */
export function mercadopagoPreapprovalId(payment: MercadoPagoPayment): string {
  const metadata = payment.metadata ?? {};
  const candidate =
    payment.preapproval_id ??
    (typeof metadata.preapproval_id === "string" ? metadata.preapproval_id : undefined) ??
    (typeof metadata.preapprovalId === "string" ? metadata.preapprovalId : undefined);
  return candidate?.trim() ?? "";
}

/** Erro do provedor com metadados seguros para log (sem credenciais nem dados do comprador). */
export class MercadoPagoApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly requestId?: string;

  constructor(message: string, options: { status: number; code?: string; requestId?: string }) {
    super(message);
    this.name = "MercadoPagoApiError";
    this.status = options.status;
    this.code = options.code;
    this.requestId = options.requestId;
  }
}

function safeProviderCode(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const code = value.trim().slice(0, 80);
  return /^[A-Za-z0-9_\-:. ]+$/.test(code) ? code : undefined;
}

function providerError(status: number, body: unknown, response: Response): MercadoPagoApiError {
  const record = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const cause = Array.isArray(record.cause) ? (record.cause[0] as Record<string, unknown> | undefined) : undefined;
  const message =
    typeof record.message === "string" && record.message.trim()
      ? `Mercado Pago: ${record.message.trim().slice(0, 200)}`
      : `Mercado Pago respondeu ${status}.`;
  return new MercadoPagoApiError(message, {
    status,
    code: safeProviderCode(record.code) ?? safeProviderCode(record.error) ?? safeProviderCode(cause?.code),
    requestId: safeProviderCode(response.headers.get("x-request-id")),
  });
}

async function mercadopagoRequest<T>(path: string, accessToken: string): Promise<T> {
  const response = await fetch(`${mercadopagoApiBase}${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw providerError(response.status, await response.json().catch(() => ({})), response);
  }
  return (await response.json()) as T;
}

export function mercadopagoGetPreapproval(id: string, accessToken: string) {
  return mercadopagoRequest<MercadoPagoPreapproval>(`/preapproval/${encodeURIComponent(id)}`, accessToken);
}

export function mercadopagoGetPayment(id: string, accessToken: string) {
  return mercadopagoRequest<MercadoPagoPayment>(`/v1/payments/${encodeURIComponent(id)}`, accessToken);
}

export function mercadopagoGetAuthorizedPayment(id: string, accessToken: string) {
  return mercadopagoRequest<MercadoPagoAuthorizedPayment>(`/authorized_payments/${encodeURIComponent(id)}`, accessToken);
}

export interface MercadoPagoCheckoutInput {
  planName: string;
  amountCents: number;
  interval: "month" | "year";
  externalReference: string;
  backUrl: string;
  payerEmail: string;
}

/** URL pública do checkout da assinatura (produção ou sandbox), quando presente. */
export function mercadopagoCheckoutUrl(resource: {
  init_point?: string | null;
  sandbox_init_point?: string | null;
}): string {
  return resource.init_point?.trim() || resource.sandbox_init_point?.trim() || "";
}

export async function mercadopagoCreateSubscription(
  input: MercadoPagoCheckoutInput,
  accessToken: string,
): Promise<{ id: string; checkoutUrl: string }> {
  const response = await fetch(`${mercadopagoApiBase}/preapproval`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      reason: `Clube Nó Pet · ${input.planName}`,
      external_reference: input.externalReference,
      payer_email: input.payerEmail,
      status: "pending",
      back_url: input.backUrl,
      auto_recurring: {
        frequency: input.interval === "year" ? 12 : 1,
        frequency_type: "months",
        transaction_amount: Number((input.amountCents / 100).toFixed(2)),
        currency_id: "BRL",
      },
    }),
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await response.json().catch(() => ({}))) as {
    id?: string;
    init_point?: string;
    sandbox_init_point?: string;
    message?: string;
  };
  const checkoutUrl = mercadopagoCheckoutUrl(body);
  if (!response.ok || !body.id || !checkoutUrl) {
    throw response.ok
      ? new MercadoPagoApiError("Mercado Pago respondeu sem a URL de checkout.", {
          status: response.status,
          code: "incomplete_response",
          requestId: safeProviderCode(response.headers.get("x-request-id")),
        })
      : providerError(response.status, body, response);
  }
  return { id: body.id, checkoutUrl };
}

export interface MercadoPagoPreapprovalUpdate {
  status?: "pending" | "authorized" | "paused" | "cancelled";
  transactionAmountCents?: number;
}

/**
 * Altera uma assinatura existente (valor para as próximas cobranças ou status).
 * Usado em upgrade/downgrade entre planos pagos e no cancelamento das
 * cobranças futuras ao mudar para o plano gratuito.
 */
export async function mercadopagoUpdatePreapproval(
  id: string,
  accessToken: string,
  update: MercadoPagoPreapprovalUpdate,
): Promise<MercadoPagoPreapproval> {
  const body: Record<string, unknown> = {};
  if (update.status) body.status = update.status;
  if (typeof update.transactionAmountCents === "number") {
    body.auto_recurring = {
      transaction_amount: Number((update.transactionAmountCents / 100).toFixed(2)),
      currency_id: "BRL",
    };
  }
  const response = await fetch(`${mercadopagoApiBase}/preapproval/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  });
  const parsed = (await response.json().catch(() => ({}))) as MercadoPagoPreapproval;
  if (!response.ok) throw providerError(response.status, parsed, response);
  return parsed;
}
