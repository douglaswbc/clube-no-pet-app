import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";

export interface BenefitRedemption {
  code: string;
  redeemedAt: Date;
  benefitTitle: string;
  partnerName: string;
}

export type BenefitRedemptionResult =
  | { redemption: BenefitRedemption }
  | { error: string; status: 403 | 404 | 409 };

/**
 * Resgata um benefício para o titular, conferindo disponibilidade, vigência,
 * estoque, elegibilidade de plano e limite por usuário. A criação do resgate e
 * o incremento de uso acontecem na mesma transação.
 */
export async function redeemBenefitForUser(
  userId: string,
  benefitId: string,
  planSlug: string
): Promise<BenefitRedemptionResult> {
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const benefit = await tx.benefit.findUnique({
      where: { id: benefitId },
      include: { partner: { select: { id: true, status: true, name: true } } },
    });
    if (!benefit || benefit.status !== "active" || benefit.partner.status !== "active") {
      return { error: "Benefício indisponível.", status: 404 as const };
    }
    if (benefit.startsAt && benefit.startsAt > now) {
      return { error: "Este benefício ainda não está ativo.", status: 409 as const };
    }
    if (benefit.endsAt && benefit.endsAt < now) {
      return { error: "Este benefício expirou.", status: 409 as const };
    }
    if (benefit.quantityTotal !== null && benefit.quantityUsed >= benefit.quantityTotal) {
      return { error: "Este benefício esgotou.", status: 409 as const };
    }

    const eligible = (benefit.eligiblePlans || "all").split(",").map((value) => value.trim()).filter(Boolean);
    // Benefício "all" é livre. Com regra explícita, exigimos um plano conhecido
    // e elegível: sem plano não é possível comprovar o direito ao resgate.
    if (!eligible.includes("all") && eligible.length > 0) {
      if (!planSlug) {
        return { error: "Não foi possível confirmar seu plano para este benefício.", status: 403 as const };
      }
      if (!eligible.includes(planSlug)) {
        return { error: "Seu plano atual não é elegível para este benefício.", status: 403 as const };
      }
    }

    const prior = await tx.benefitRedemption.count({
      where: { benefitId, userId, status: "confirmed" },
    });
    if (prior >= benefit.limitPerUser) {
      return { error: "Você já atingiu o limite de resgates para este benefício.", status: 409 as const };
    }

    const code = "CNP-" + randomBytes(4).toString("hex").toUpperCase();
    const redemption = await tx.benefitRedemption.create({
      data: { benefitId, partnerId: benefit.partnerId, userId, code, status: "confirmed" },
    });
    await tx.benefit.update({ where: { id: benefitId }, data: { quantityUsed: { increment: 1 } } });

    return {
      redemption: {
        code: redemption.code,
        redeemedAt: redemption.redeemedAt,
        benefitTitle: benefit.title,
        partnerName: benefit.partner.name,
      },
    };
  });
}
