import { z } from "zod";
import type { BillingSnapshot } from "@/lib/billing-sync";

export const hotmartProvider = "hotmart";
export const hotmartWebhookPath = "/api/webhooks/hotmart";

const identifier = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const numericId = z.union([z.string().regex(/^[1-9]\d{0,19}$/), z.number().int().positive().safe()]).transform(String);
const timestamp = z.union([z.string().regex(/^\d{1,15}$/).transform(Number), z.number()])
  .pipe(z.number().int().positive().max(8_640_000_000_000_000))
  .transform((value) => new Date(value));
const email = z.string().trim().toLowerCase().email().max(254);
const subscriber = z.object({ code: identifier, email: z.string().nullish() });
const purchaseTypes = z.enum([
  "PURCHASE_APPROVED", "PURCHASE_REFUNDED", "PURCHASE_CHARGEBACK", "PURCHASE_DELAYED", "PURCHASE_EXPIRED",
]);

export const hotmartNotice = z.object({
  id: identifier,
  version: z.literal("2.0.0"),
  event: z.string().max(100),
  creation_date: timestamp,
  data: z.record(z.string(), z.unknown()),
});

const product = z.object({ product: z.object({ id: numericId }) });
const purchaseData = z.object({
  buyer: z.object({ email: z.string().nullish() }).nullish(),
  subscription: z.object({
    status: z.string().nullish(),
    subscriber,
  }).nullish(),
  purchase: z.object({
    transaction: identifier,
    order_date: timestamp,
    approved_date: timestamp.nullish(),
    date_next_charge: timestamp.nullish(),
    price: z.object({ value: z.number().nonnegative().max(21_474_836), currency_value: z.string().nullish() }).nullish(),
    offer: z.object({ code: identifier }).nullish(),
  }),
});
const cancellationData = z.object({
  subscriber,
  cancellation_date: timestamp,
});

export function hotmartConfig() {
  const hottok = process.env.HOTMART_HOTTOK?.trim();
  const productId = numericId.safeParse(process.env.HOTMART_PRODUCT_ID?.trim());
  return hottok && productId.success ? { hottok, productId: productId.data } : null;
}

export function hotmartBillingSnapshot(notice: z.infer<typeof hotmartNotice>, expectedProductId?: string): BillingSnapshot | null {
  const type = purchaseTypes.safeParse(notice.event);
  if (!type.success && notice.event !== "SUBSCRIPTION_CANCELLATION") return null;
  const productId = product.parse(notice.data).product.id;
  if (expectedProductId && productId !== expectedProductId) return null;

  if (notice.event === "SUBSCRIPTION_CANCELLATION") {
    const cancellation = cancellationData.parse(notice.data);
    return {
      id: cancellation.subscriber.code,
      productId,
      email: email.safeParse(cancellation.subscriber.email).data ?? null,
      providerStatus: "cancelled",
      providerUpdatedAt: cancellation.cancellation_date,
      payment: null,
    };
  }

  const { purchase, subscription, buyer } = purchaseData.parse(notice.data);
  if (!subscription) return null;

  const buyerEmail = email.safeParse(buyer?.email).data ?? email.safeParse(subscription.subscriber.email).data ?? null;
  if (type.data === "PURCHASE_DELAYED" || type.data === "PURCHASE_EXPIRED") {
    return {
      id: subscription.subscriber.code,
      productId,
      email: buyerEmail,
      providerStatus: "paused",
      providerUpdatedAt: notice.creation_date,
      signalPeriodAt: purchase.order_date,
      payment: null,
    };
  }

  const approved = type.data === "PURCHASE_APPROVED";
  const allowTrial = process.env.HOTMART_ALLOW_TRIAL === "true";
  if (approved && purchase.price?.value === 0 && !allowTrial) return null;
  const paidUntil = approved ? purchase.date_next_charge : null;
  if (approved && (!paidUntil || paidUntil <= purchase.order_date)) {
    throw new Error("A renovação da assinatura precisa informar a próxima cobrança.");
  }

  const updatedAt = approved ? purchase.approved_date ?? notice.creation_date : notice.creation_date;
  const subscriptionCanceled = subscription.status?.startsWith("CANCELLED_");
  return {
    id: subscription.subscriber.code,
    productId,
    offerCode: purchase.offer?.code,
    offerAmountCents: purchase.price?.currency_value === "BRL" ? Math.round(purchase.price.value * 100) : undefined,
    email: buyerEmail,
    providerStatus: approved ? subscriptionCanceled ? "cancelled" : "authorized" : null,
    providerUpdatedAt: updatedAt,
    payment: {
      id: purchase.transaction,
      status: approved ? "approved" : type.data === "PURCHASE_REFUNDED" ? "refunded" : "charged_back",
      periodAt: purchase.order_date,
      updatedAt,
      paidUntil: paidUntil ?? null,
    },
  };
}
