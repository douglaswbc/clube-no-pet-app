import { prisma } from "@/lib/prisma";
import { getLegalSettings } from "@/lib/legal";
import { hotmartProvider } from "@/lib/hotmart";
import type { Prisma } from "@/generated/prisma/client";

export const accessOverrides = ["automatic", "allowed", "blocked"] as const;
export type AccessOverride = (typeof accessOverrides)[number];
const paidStatuses = ["active", "canceled", "past_due"];

interface MembershipSubscription {
  status: string;
  paidUntil: Date | null;
}

export function resolveMembership(
  accessOverride: string,
  subscriptions: MembershipSubscription[],
  now = new Date(),
  requirePaid = process.env.REQUIRE_PAID_SUBSCRIPTION === "true",
  legacyMember = true,
  promotionalAccess = false,
) {
  if (accessOverride === "blocked") return { allowed: false, label: "Acesso suspenso" };
  if (accessOverride === "allowed") return { allowed: true, label: "Acesso liberado manualmente" };
  if (promotionalAccess) return { allowed: true, label: "Acesso promocional vigente" };

  const active = subscriptions.some(({ status, paidUntil }) =>
    paidStatuses.includes(status) && Boolean(paidUntil && paidUntil > now)
  );
  if (active) return { allowed: true, label: "Assinatura ativa" };
  if (!legacyMember) return { allowed: true, label: "Plano Essencial" };
  if (subscriptions.length || requirePaid) {
    return { allowed: false, label: "Assinatura pendente ou vencida" };
  }
  return { allowed: true, label: "Acesso pelo cadastro existente" };
}

/**
 * A exigência de assinatura pode ser ligada no painel administrativo (banco).
 * A variável de ambiente continua valendo como fallback para instalações antigas.
 */
export async function requiresPaidSubscription() {
  if (process.env.REQUIRE_PAID_SUBSCRIPTION === "true") return true;
  const settings = await getLegalSettings();
  return settings.requirePaidSubscription;
}

export async function hasPaidSubscription(email: string, db: Pick<Prisma.TransactionClient, "billingSubscription"> = prisma) {
  const paid = await db.billingSubscription.findFirst({
    where: { email, provider: hotmartProvider, status: { in: paidStatuses }, paidUntil: { gt: new Date() } },
    select: { id: true },
  });
  return Boolean(paid);
}

export async function getMembership(email: string, accessOverride: string, legacyMember = true) {
  const [subscriptions, requirePaid, grant] = await Promise.all([
    prisma.billingSubscription.findMany({
      where: { email, provider: hotmartProvider },
      select: { status: true, paidUntil: true },
    }),
    requiresPaidSubscription(),
    prisma.planGrant.findFirst({where:{user:{email},revokedAt:null,expiresAt:{gt:new Date()}},select:{id:true}}),
  ]);
  return resolveMembership(accessOverride, subscriptions, new Date(), requirePaid, legacyMember,Boolean(grant));
}
