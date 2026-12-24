import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";

/**
 * Programa de indicação entre tutores.
 *
 * Regras:
 * - Cada tutor tem um código único (`ReferralCode`).
 * - A indicação só é recompensada depois do pagamento aprovado de uma
 *   assinatura iniciada por uma `BillingIntent` com o código informado.
 * - Indicador e indicado recebem 30 dias do plano comprado via `PlanGrant`.
 * - Reembolso/chargeback revoga as concessões e marca a indicação como
 *   `reversed`.
 * - Um indicado só pode ser indicado uma vez; autoindicação é recusada.
 */
export const referralRewardDays = 30;

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function normalizeReferralCode(value: string) {
  return value.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20);
}

export function newReferralCode() {
  const bytes = randomBytes(6);
  const suffix = Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
  return `NP-${suffix}`;
}

export function referralRewardExpiry(now = new Date()) {
  return new Date(now.getTime() + referralRewardDays * 86_400_000);
}

export async function getOrCreateReferralCode(userId: string) {
  const existing = await prisma.referralCode.findUnique({ where: { userId } });
  if (existing) return existing;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      return await prisma.referralCode.create({ data: { userId, code: newReferralCode() } });
    } catch (error) {
      const code = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
      if (code !== "P2002") throw error;
    }
  }
  throw new Error("Não foi possível gerar um código de indicação.");
}

export interface ReferralSummary {
  code: string;
  sharePath: string;
  active: boolean;
  pending: number;
  rewarded: number;
  reversed: number;
}

export async function getReferralSummary(userId: string): Promise<ReferralSummary> {
  const referralCode = await getOrCreateReferralCode(userId);
  const grouped = await prisma.referral.groupBy({
    by: ["status"],
    where: { referrerId: userId },
    _count: { _all: true },
  });
  const count = (status: string) => grouped.find((row) => row.status === status)?._count._all ?? 0;
  return {
    code: referralCode.code,
    sharePath: `/cadastro?ref=${encodeURIComponent(referralCode.code)}`,
    active: referralCode.active,
    pending: count("pending"),
    rewarded: count("rewarded"),
    reversed: count("reversed"),
  };
}

/**
 * Registra a indicação pendente de quem se cadastrou pela URL compartilhada.
 * First-touch: a primeira associação é mantida, autoindicação e código
 * inativo são recusados, e nada é recompensado antes do pagamento aprovado.
 */
export async function recordPendingReferral(userId: string, rawCode: string | undefined | null) {
  const code = rawCode ? normalizeReferralCode(rawCode) : "";
  if (!code) return null;
  try {
    const existing = await prisma.referral.findUnique({
      where: { referredUserId: userId },
      select: { id: true },
    });
    if (existing) return existing;
    const referralCode = await prisma.referralCode.findUnique({
      where: { code },
      select: { id: true, userId: true, active: true },
    });
    if (!referralCode?.active || referralCode.userId === userId) return null;
    return await prisma.referral.create({
      data: {
        codeId: referralCode.id,
        referrerId: referralCode.userId,
        referredUserId: userId,
        status: "pending",
      },
      select: { id: true },
    });
  } catch (error) {
    const codeValue = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    if (codeValue === "P2002") return null;
    throw error;
  }
}

/**
 * Qualifica e recompensa a indicação de uma intenção de checkout cujo
 * pagamento foi aprovado. Idempotente: uma segunda chamada não gera novas
 * concessões.
 */
export async function qualifyReferralForIntent(intentId: string, paymentId: string) {
  try {
    return await prisma.$transaction(async (tx) => {
      const intent = await tx.billingIntent.findUnique({ where: { id: intentId } });
      if (!intent) return null;
      const code = intent.referralCode ? normalizeReferralCode(intent.referralCode) : "";
      if (!code) return null;
      const referralCode = await tx.referralCode.findUnique({ where: { code } });
      if (!referralCode?.active || referralCode.userId === intent.userId) return null;
      const existing = await tx.referral.findUnique({ where: { referredUserId: intent.userId } });
      if (existing && existing.status !== "pending") return null;
      if (existing && existing.codeId !== referralCode.id) return null;

      const now = new Date();
      const referral = existing
        ? await tx.referral.update({
            where: { id: existing.id },
            data: { intentId: intent.id, paymentId, status: "qualified", qualifiedAt: now },
          })
        : await tx.referral.create({
            data: {
              codeId: referralCode.id,
              referrerId: referralCode.userId,
              referredUserId: intent.userId,
              intentId: intent.id,
              paymentId,
              status: "qualified",
              qualifiedAt: now,
            },
          });
      const plan = await tx.plan.findUnique({ where: { id: intent.planId }, select: { id: true } });
      if (!plan) return referral;

      const expiresAt = referralRewardExpiry(now);
      for (const userId of [referralCode.userId, intent.userId]) {
        const grant = await tx.planGrant.create({
          data: {
            userId,
            planId: plan.id,
            expiresAt,
            reason: `Indicação ${referralCode.code}`,
            grantedBy: "referral",
          },
        });
        await tx.referralReward.create({ data: { referralId: referral.id, userId, planGrantId: grant.id } });
      }
      return tx.referral.update({
        where: { id: referral.id },
        data: { status: "rewarded", rewardedAt: now },
      });
    });
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    if (code === "P2002") return null;
    throw error;
  }
}

/** Revoga as recompensas após estorno/chargeback do pagamento que as gerou. */
export async function reverseReferralForPayment(paymentId: string) {
  const referral = await prisma.referral.findFirst({
    where: { paymentId, status: "rewarded" },
    include: { rewards: { select: { id: true, planGrantId: true } } },
  });
  if (!referral) return null;
  const now = new Date();
  const grantIds = referral.rewards.flatMap((reward) => (reward.planGrantId ? [reward.planGrantId] : []));
  await prisma.$transaction([
    prisma.planGrant.updateMany({ where: { id: { in: grantIds }, revokedAt: null }, data: { revokedAt: now } }),
    prisma.referralReward.updateMany({ where: { referralId: referral.id, revokedAt: null }, data: { revokedAt: now } }),
    prisma.referral.update({ where: { id: referral.id }, data: { status: "reversed", reversedAt: now } }),
  ]);
  return referral.id;
}
