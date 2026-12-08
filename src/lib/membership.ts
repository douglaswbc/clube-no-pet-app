import { prisma } from "@/lib/prisma";
import { hotmartProvider } from "@/lib/hotmart";
import type { Prisma } from "@/generated/prisma/client";

export const accessOverrides = ["automatic", "allowed", "blocked"] as const;
export type AccessOverride = (typeof accessOverrides)[number];
const paidStatuses = ["active", "canceled", "past_due"];

interface MembershipSubscription {
  status: string;
  paidUntil: Date | null;
}

export function resolveMembership(accessOverride: string, subscriptions: MembershipSubscription[], now = new Date()) {
  if (accessOverride === "blocked") return { allowed: false, label: "Acesso suspenso" };
  if (accessOverride === "allowed") return { allowed: true, label: "Acesso liberado manualmente" };

  const active = subscriptions.some(({ status, paidUntil }) =>
    paidStatuses.includes(status) && Boolean(paidUntil && paidUntil > now)
  );
  if (active) return { allowed: true, label: "Assinatura ativa" };
  if (subscriptions.length || process.env.REQUIRE_PAID_SUBSCRIPTION === "true") {
    return { allowed: false, label: "Assinatura pendente ou vencida" };
  }
  return { allowed: true, label: "Acesso pelo cadastro existente" };
}

export async function hasPaidSubscription(email: string, db: Pick<Prisma.TransactionClient, "billingSubscription"> = prisma) {
  const paid = await db.billingSubscription.findFirst({
    where: { email, provider: hotmartProvider, status: { in: paidStatuses }, paidUntil: { gt: new Date() } },
    select: { id: true },
  });
  return Boolean(paid);
}

export async function getMembership(email: string, accessOverride: string) {
  const subscriptions = await prisma.billingSubscription.findMany({
    where: { email, provider: hotmartProvider },
    select: { status: true, paidUntil: true },
  });
  return resolveMembership(accessOverride, subscriptions);
}
