import { prisma } from "@/lib/prisma";

type ContractStatus = "pending" | "authorized" | "paused" | "cancelled";

export type BillingSnapshot = {
  id: string;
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
  const providerIsNewer = snapshot.providerStatus !== null && (!current || snapshot.providerUpdatedAt > current.providerUpdatedAt || (
    snapshot.providerUpdatedAt.getTime() === current.providerUpdatedAt.getTime() &&
    contractPriority[snapshot.providerStatus] >= (contractPriority[current.providerStatus] ?? 0)
  ));
  const providerStatus = (providerIsNewer ? snapshot.providerStatus : current?.providerStatus) ?? "pending";
  const providerUpdatedAt = providerIsNewer ? snapshot.providerUpdatedAt : current?.providerUpdatedAt ?? new Date(0);
  const payment = snapshot.payment;
  const replacesPayment = Boolean(payment && settledStatuses.includes(payment.status) && (
    !current?.paymentPeriodAt || payment.periodAt > current.paymentPeriodAt ||
    (payment.periodAt.getTime() === current.paymentPeriodAt.getTime() && (
      (payment.id === current.paymentId && (!current.paymentUpdatedAt || payment.updatedAt >= current.paymentUpdatedAt)) ||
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

export async function syncBillingSubscription(provider: string, eventId: string, topic: string, snapshot: BillingSnapshot) {
  const id = `${provider}:${snapshot.id.toLowerCase()}`;
  try {
    return await prisma.$transaction(async (tx) => {
      if (await tx.billingEvent.findUnique({ where: { id: eventId }, select: { id: true } })) return false;
      const current = await tx.billingSubscription.findUnique({ where: { id } });
      const update = nextBillingState(current, snapshot);
      await tx.billingSubscription.upsert({
        where: { id },
        create: { id, provider, ...update },
        update,
      });
      await tx.billingEvent.create({
        data: { id: eventId, provider, type: topic, eventAt: update.eventAt },
      });
      return true;
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002" &&
        await prisma.billingEvent.findUnique({ where: { id: eventId }, select: { id: true } })) return false;
    throw error;
  }
}
