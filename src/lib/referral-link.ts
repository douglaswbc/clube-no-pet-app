import { prisma } from "@/lib/prisma";
import { getLegalSettings } from "@/lib/legal";
import { normalizeReferralCode } from "@/lib/referral";

/**
 * Vínculo único e permanente de indicação do tutor.
 *
 * Um tutor tem no máximo um código vinculado: o de outro tutor (gera
 * recompensa de 30 dias) ou o de um parceiro/afiliado (atribuição comercial
 * e comissão na primeira cobrança). O vínculo nasce no cadastro pela URL,
 * ao informar o código manualmente ou no checkout, e não é removível pelo
 * tutor — só pode ser corrigido pelo admin, com auditoria.
 */

export type LinkedReferralKind = "tutor" | "partner";

export interface LinkedReferral {
  code: string;
  kind: LinkedReferralKind;
  label: string;
  status: string;
  locked: true;
}

export type ReferralLinkErrorField = "invalid_code" | "already_linked" | "self_referral" | "inactive" | "ambiguous";

export class ReferralLinkError extends Error {
  readonly field: ReferralLinkErrorField;

  constructor(field: ReferralLinkErrorField, message: string) {
    super(message);
    this.name = "ReferralLinkError";
    this.field = field;
  }
}

type ResolvedCode =
  | { kind: "tutor"; code: string; codeId: string; ownerId: string; active: boolean }
  | { kind: "partner"; code: string; partnerId: string; partnerName: string; active: boolean };

async function resolveCode(rawCode: string): Promise<ResolvedCode> {
  const code = normalizeReferralCode(rawCode);
  if (!code) throw new ReferralLinkError("invalid_code", "Informe um código de indicação válido.");

  const [tutorCode, partner] = await Promise.all([
    prisma.referralCode.findUnique({
      where: { code },
      select: { id: true, code: true, userId: true, active: true },
    }),
    prisma.partner.findUnique({
      where: { referralCode: code },
      select: { id: true, referralCode: true, name: true, status: true },
    }),
  ]);

  if (tutorCode && partner) {
    throw new ReferralLinkError("ambiguous", "Este código é usado por mais de um programa. Fale com o suporte.");
  }
  if (tutorCode) {
    return { kind: "tutor", code: tutorCode.code, codeId: tutorCode.id, ownerId: tutorCode.userId, active: tutorCode.active };
  }
  if (partner) {
    return {
      kind: "partner",
      code: partner.referralCode,
      partnerId: partner.id,
      partnerName: partner.name,
      active: partner.status === "active",
    };
  }
  throw new ReferralLinkError("invalid_code", "Código de indicação não encontrado.");
}

export async function getLinkedReferral(userId: string): Promise<LinkedReferral | null> {
  const referral = await prisma.referral.findUnique({
    where: { referredUserId: userId },
    select: {
      status: true,
      code: { select: { code: true, user: { select: { nome: true } } } },
    },
  });
  if (referral) {
    return {
      code: referral.code.code,
      kind: "tutor",
      label: referral.code.user.nome?.trim() || "Outro tutor",
      status: referral.status,
      locked: true,
    };
  }

  const lead = await prisma.acquisitionLead.findFirst({
    where: { userId, code: { not: "" } },
    orderBy: { signupAt: "asc" },
    select: { code: true, partnerId: true, partner: { select: { name: true, referralCode: true } } },
  });
  if (!lead) return null;

  const partner =
    lead.partner ??
    (await prisma.partner.findUnique({
      where: { referralCode: lead.code },
      select: { name: true, referralCode: true },
    }));
  if (partner) {
    return { code: partner.referralCode, kind: "partner", label: partner.name, status: "linked", locked: true };
  }
  // Código de tutor gravado na origem antes da existência de `Referral`.
  return { code: lead.code, kind: "tutor", label: "Outro tutor", status: "linked", locked: true };
}

async function createTutorLink(userId: string, resolved: Extract<ResolvedCode, { kind: "tutor" }>) {
  await prisma.referral.create({
    data: { codeId: resolved.codeId, referrerId: resolved.ownerId, referredUserId: userId, status: "pending" },
  });
}

async function ensurePartnerLead(userId: string, resolved: Extract<ResolvedCode, { kind: "partner" }>) {
  const lead = await prisma.acquisitionLead.findFirst({
    where: { userId },
    orderBy: { signupAt: "asc" },
    select: { id: true, code: true },
  });
  const data = { code: resolved.code, partnerId: resolved.partnerId, source: "partner_referral", medium: "referral_code" };
  if (lead) {
    await prisma.acquisitionLead.update({ where: { id: lead.id }, data });
  } else {
    await prisma.acquisitionLead.create({ data: { userId, landingPath: "/app?tab=conta", ...data } });
  }
}

/**
 * Conclui o vínculo do código informado. Idempotente para o mesmo código;
 * um código diferente do já vinculado é recusado (`already_linked`).
 */
export async function linkReferralCode(input: { userId: string; code: string }): Promise<LinkedReferral> {
  const code = normalizeReferralCode(input.code);
  const existing = await getLinkedReferral(input.userId);
  if (existing) {
    if (normalizeReferralCode(existing.code) === code) return existing;
    throw new ReferralLinkError("already_linked", "Sua conta já tem um código de indicação vinculado.");
  }

  const resolved = await resolveCode(code);
  if (!resolved.active) {
    throw new ReferralLinkError("inactive", "Este código de indicação não está ativo.");
  }
  if (resolved.kind === "tutor" && resolved.ownerId === input.userId) {
    throw new ReferralLinkError("self_referral", "Você não pode usar o seu próprio código de indicação.");
  }

  try {
    if (resolved.kind === "tutor") {
      await createTutorLink(input.userId, resolved);
    } else {
      await ensurePartnerLead(input.userId, resolved);
    }
  } catch (error) {
    const field = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    if (field === "P2002") {
      const raced = await getLinkedReferral(input.userId);
      if (raced && normalizeReferralCode(raced.code) === code) return raced;
      throw new ReferralLinkError("already_linked", "Sua conta já tem um código de indicação vinculado.");
    }
    throw error;
  }

  const linked = await getLinkedReferral(input.userId);
  if (!linked) throw new ReferralLinkError("invalid_code", "Não foi possível concluir o vínculo. Tente novamente.");
  return linked;
}

/**
 * Correção administrativa do vínculo. Só troca vínculos ainda pendentes;
 * recompensa já concedida não é substituída.
 */
export async function replaceLinkedReferral(input: { userId: string; code: string }): Promise<LinkedReferral> {
  const resolved = await resolveCode(input.code);
  if (!resolved.active) {
    throw new ReferralLinkError("inactive", "Este código de indicação não está ativo.");
  }
  if (resolved.kind === "tutor" && resolved.ownerId === input.userId) {
    throw new ReferralLinkError("self_referral", "O tutor não pode usar o próprio código de indicação.");
  }

  await prisma.$transaction(async (tx) => {
    const existing = await tx.referral.findUnique({ where: { referredUserId: input.userId } });
    if (existing && existing.status !== "pending") {
      throw new ReferralLinkError("already_linked", "Indicação já recompensada não pode ser substituída.");
    }
    if (existing) await tx.referral.delete({ where: { id: existing.id } });

    const lead = await tx.acquisitionLead.findFirst({
      where: { userId: input.userId },
      orderBy: { signupAt: "asc" },
      select: { id: true },
    });
    if (resolved.kind === "tutor") {
      await tx.referral.create({
        data: { codeId: resolved.codeId, referrerId: resolved.ownerId, referredUserId: input.userId, status: "pending" },
      });
      if (lead) await tx.acquisitionLead.update({ where: { id: lead.id }, data: { code: resolved.code, partnerId: null } });
    } else if (lead) {
      await tx.acquisitionLead.update({
        where: { id: lead.id },
        data: { code: resolved.code, partnerId: resolved.partnerId, source: "partner_referral", medium: "referral_code" },
      });
    } else {
      await tx.acquisitionLead.create({
        data: {
          userId: input.userId,
          landingPath: "/app?tab=conta",
          code: resolved.code,
          partnerId: resolved.partnerId,
          source: "partner_referral",
          medium: "referral_code",
        },
      });
    }
  });

  const linked = await getLinkedReferral(input.userId);
  if (!linked) throw new ReferralLinkError("invalid_code", "Não foi possível concluir o vínculo. Tente novamente.");
  return linked;
}

/**
 * Cria a comissão do parceiro na primeira cobrança aprovada de um indicado.
 * Idempotente por pagamento; o percentual vem da configuração do programa
 * de afiliados no momento da aprovação.
 */
export async function qualifyPartnerCommissionForIntent(
  intentId: string,
  paymentId: string,
  paymentAmountCents?: number,
) {
  const intent = await prisma.billingIntent.findUnique({ where: { id: intentId } });
  if (!intent || !paymentAmountCents || paymentAmountCents <= 0) return null;
  const code = normalizeReferralCode(intent.referralCode);
  if (!code) return null;

  const partner = await prisma.partner.findUnique({
    where: { referralCode: code },
    select: { id: true, status: true },
  });
  if (!partner || partner.status !== "active") return null;

  const percent = (await getLegalSettings()).affiliateFirstPercent;
  const amountCents = Math.round((paymentAmountCents * percent) / 100);
  if (amountCents <= 0) return null;

  try {
    return await prisma.partnerCommission.create({
      data: {
        partnerId: partner.id,
        userId: intent.userId,
        paymentId,
        billingIntentId: intent.id,
        amountCents,
        percent,
        status: "pending",
      },
      select: { id: true },
    });
  } catch (error) {
    const field = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    if (field === "P2002") return null;
    throw error;
  }
}

export async function reversePartnerCommissionForPayment(paymentId: string) {
  const updated = await prisma.partnerCommission.updateMany({
    where: { paymentId, status: { not: "reversed" } },
    data: { status: "reversed", reversedAt: new Date() },
  });
  return updated.count > 0;
}
