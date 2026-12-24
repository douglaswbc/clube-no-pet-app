import { prisma } from "@/lib/prisma";

type ContractStatus = "pending" | "authorized" | "paused" | "cancelled";

export type BillingSnapshot = {
  id: string;
  productId?: string;
  offerCode?: string;
  offerAmountCents?: number;
  signalPeriodAt?: Date;
  email: string | null;
  providerStatus: ContractStatus | null;
  providerUpdatedAt: Date;
  payment: {
    id: string;
    status: string;
    periodAt: Date;
    updatedAt: Date;
    paidUntil: Date | null;
  } | null;
};

const settledStatuses = ["approved", "refunded", "charged_back"];
const contractPriority: Record<string, number> = { pending: 0, authorized: 1, paused: 2, cancelled: 3 };
const paymentPriority: Record<string, number> = { approved: 0, refunded: 1, charged_back: 2 };

export interface BillingCurrentState {
  email: string | null;
  providerStatus: string;
  providerUpdatedAt: Date;
  paidUntil: Date | null;
  paymentId: string | null;
  paymentStatus: string | null;
  paymentPeriodAt: Date | null;
  paymentUpdatedAt: Date | null;
}

/**
 * Calcula o próximo estado da assinatura a partir do evento recebido.
 * Mantida pura para poder ser testada sem banco de dados.
 */
export function nextBillingState(current: BillingCurrentState | null, snapshot: BillingSnapshot) {
  const lateInvoice = snapshot.signalPeriodAt && current?.paymentPeriodAt && snapshot.signalPeriodAt <= current.paymentPeriodAt;
  const pausedAfterCancellation = snapshot.providerStatus === "paused" && current?.providerStatus === "cancelled";
  const providerIsNewer = snapshot.providerStatus !== null && !lateInvoice && !pausedAfterCancellation && (!current || snapshot.providerUpdatedAt > current.providerUpdatedAt || (
    snapshot.providerUpdatedAt.getTime() === current.providerUpdatedAt.getTime() &&
    contractPriority[snapshot.providerStatus] >= (contractPriority[current.providerStatus] ?? 0)
  ));
  const providerStatus = (providerIsNewer ? snapshot.providerStatus : current?.providerStatus) ?? "pending";
  const providerUpdatedAt = providerIsNewer ? snapshot.providerUpdatedAt : current?.providerUpdatedAt ?? new Date(0);
  const payment = snapshot.payment;
  const replacesPayment = Boolean(payment && settledStatuses.includes(payment.status) && (
    !current?.paymentPeriodAt || payment.periodAt > current.paymentPeriodAt ||
    (payment.periodAt.getTime() === current.paymentPeriodAt.getTime() && (
      (payment.id === current.paymentId && (!current.paymentUpdatedAt || payment.updatedAt > current.paymentUpdatedAt || (
        payment.updatedAt.getTime() === current.paymentUpdatedAt.getTime() &&
        paymentPriority[payment.status] >= (paymentPriority[current.paymentStatus ?? ""] ?? 0)
      ))) ||
      (payment.id !== current.paymentId && payment.status === "approved" && (!current.paymentUpdatedAt || payment.updatedAt > current.paymentUpdatedAt))
    ))
  ));
  const trackedPayment = replacesPayment && payment ? payment : null;
  const paymentStatus = trackedPayment?.status ?? current?.paymentStatus ?? null;
  const retainPaidUntil = !trackedPayment || (trackedPayment.status === "approved" && trackedPayment.id === current?.paymentId);
  const paidUntil = trackedPayment?.paidUntil ?? (retainPaidUntil ? current?.paidUntil ?? null : null);

  let status = "pending";
  if (paymentStatus === "refunded" || paymentStatus === "charged_back") status = "refunded";
  else if (providerStatus === "cancelled") status = "canceled";
  else if (providerStatus === "paused") status = "past_due";
  else if (providerStatus === "authorized" && paymentStatus === "approved" && paidUntil) status = "active";

  const eventAt = new Date(Math.max(providerUpdatedAt.getTime(), (trackedPayment?.updatedAt ?? current?.paymentUpdatedAt)?.getTime() ?? 0));
  return {
    email: current?.email ?? snapshot.email,
    providerStatus,
    providerUpdatedAt,
    status,
    paidUntil,
    paymentId: trackedPayment?.id ?? current?.paymentId ?? null,
    paymentStatus,
    paymentPeriodAt: trackedPayment?.periodAt ?? current?.paymentPeriodAt ?? null,
    paymentUpdatedAt: trackedPayment?.updatedAt ?? current?.paymentUpdatedAt ?? null,
    eventAt,
  };
}

export interface PendingPlanSignal {
  pendingPlanId: string | null;
  pendingEffectiveAt: Date | null;
}

/**
 * A mudança agendada (upgrade/downgrade entre pagos) só é aplicada quando uma
 * cobrança aprovada chega na data efetiva combinada com o provedor. A folga
 * de um minuto absorve diferenças de arredondamento do horário da cobrança.
 */
export function pendingPlanApplies(
  current: PendingPlanSignal | null,
  payment: { status: string; periodAt: Date } | null,
): boolean {
  if (!current?.pendingPlanId || !payment || payment.status !== "approved") return false;
  if (!current.pendingEffectiveAt) return true;
  return payment.periodAt.getTime() >= current.pendingEffectiveAt.getTime() - 60_000;
}

/**
 * Plano conhecido pela intenção de checkout, usado quando o provedor não tem
 * catálogo de ofertas mapeado em `PlanPrice` (caso do Mercado Pago).
 */
export interface BillingPlanOverride {
  planId: string;
  interval: string;
  planName: string;
  priceCents?: number;
}

export async function syncBillingSubscription(
  provider: string,
  eventId: string,
  topic: string,
  snapshot: BillingSnapshot,
  legacyProductId: string,
  planOverride?: BillingPlanOverride,
) {
  const id = `${provider}:${snapshot.id.toLowerCase()}`;
  try {
    return await prisma.$transaction(async (tx) => {
      if (await tx.billingEvent.findUnique({ where: { id: eventId }, select: { id: true } })) return "duplicate";
      const current = await tx.billingSubscription.findUnique({ where: { id } });
      const productId = snapshot.productId;
      if (!productId || (current?.externalProductId && current.externalProductId !== productId)) return "ignored";
      const approved = snapshot.payment?.status === "approved";
      const prices = await tx.planPrice.findMany({
        where: { provider, providerProductId: productId, providerOfferCode: { not: "" } },
        orderBy: [{ active: "desc" }, { version: "desc" }],
        include: { plan: { select: { name: true } } },
      });
      const matches = prices.filter((price) => price.providerOfferCode === snapshot.offerCode);
      if (matches.length > 0 && matches.some((price) => price.planId !== matches[0].planId || price.interval !== matches[0].interval)) {
        throw new Error("Oferta externa vinculada a planos ou períodos diferentes.");
      }
      const overrideMapping = planOverride
        ? { planId: planOverride.planId, interval: planOverride.interval, plan: { name: planOverride.planName } }
        : undefined;
      const mapping = matches[0] ?? overrideMapping;
      const knownProduct = Boolean(overrideMapping) || productId === legacyProductId || prices.length > 0 || current?.externalProductId === productId;
      if (!knownProduct) return "ignored";
      if (approved && !mapping && (
        productId !== legacyProductId || (prices.length > 0 && !current?.paymentId)
      )) return "ignored";

      const update = nextBillingState(current, snapshot);
      const acceptedApproval = approved
        && update.paymentStatus === "approved"
        && update.paymentId === snapshot.payment?.id
        && update.paymentUpdatedAt?.getTime() === snapshot.payment?.updatedAt.getTime();
      const scheduled = acceptedApproval && mapping && pendingPlanApplies(current, snapshot.payment)
        ? await tx.plan.findUnique({ where: { id: current!.pendingPlanId! }, select: { name: true } })
        : null;
      const planUpdate = acceptedApproval && mapping ? (scheduled && current?.pendingPlanId ? {
        planId: current.pendingPlanId,
        planSnapshotName: scheduled.name,
        planSnapshotInterval: current.pendingPlanInterval || mapping.interval,
        planSnapshotPriceCents: current.pendingPlanPriceCents > 0
          ? current.pendingPlanPriceCents
          : snapshot.offerAmountCents ?? planOverride?.priceCents ?? 0,
        pendingPlanId: null,
        pendingPlanInterval: "",
        pendingPlanPriceCents: 0,
        pendingEffectiveAt: null,
      } : {
        planId: mapping.planId,
        planSnapshotName: mapping.plan.name,
        planSnapshotInterval: mapping.interval,
        planSnapshotPriceCents: snapshot.offerAmountCents ?? (
          current?.planId === mapping.planId && current.planSnapshotInterval === mapping.interval
            ? current.planSnapshotPriceCents : planOverride?.priceCents ?? 0
        ),
      }) : {};
      const data = { ...update, ...planUpdate, externalProductId: productId };
      await tx.billingSubscription.upsert({
        where: { id },
        create: { id, provider, ...data },
        update: data,
      });
      await tx.billingEvent.create({
        data: { id: eventId, provider, type: topic, eventAt: snapshot.providerUpdatedAt, subscriptionId: id },
      });
      return "processed";
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002" &&
        await prisma.billingEvent.findUnique({ where: { id: eventId }, select: { id: true } })) return "duplicate";
    throw error;
  }
}
