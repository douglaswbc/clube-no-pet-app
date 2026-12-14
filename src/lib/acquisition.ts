import { prisma } from "@/lib/prisma";
import { hasAttribution, normalizeAttribution, type AttributionInput } from "@/lib/attribution";

export interface RecordAcquisitionInput extends AttributionInput {
  userId: string;
  landingPath?: string;
}

/**
 * Registra a origem de aquisição de uma conta.
 *
 * Regra first-touch: a primeira origem registrada é mantida e não é
 * sobrescrita por acessos posteriores. O registro é interno do Clube e não
 * expõe dados pessoais do tutor ao parceiro.
 */
export async function recordAcquisitionLead({ userId, landingPath = "/cadastro", ...input }: RecordAcquisitionInput) {
  const attribution = normalizeAttribution(input);
  if (!hasAttribution(attribution)) return null;

  const existing = await prisma.acquisitionLead.findFirst({
    where: { userId },
    select: { id: true },
  });
  if (existing) return existing;

  const [partner, campaign] = await Promise.all([
    attribution.referralCode
      ? prisma.partner.findUnique({
          where: { referralCode: attribution.referralCode },
          select: { id: true },
        })
      : Promise.resolve(null),
    attribution.utmCampaign
      ? prisma.campaign.findFirst({
          where: { slug: attribution.utmCampaign, status: "active" },
          select: { id: true },
        })
      : Promise.resolve(null),
  ]);

  return prisma.acquisitionLead.create({
    data: {
      userId,
      partnerId: partner?.id ?? null,
      campaignId: campaign?.id ?? null,
      source: attribution.utmSource || (attribution.referralCode ? "partner_referral" : ""),
      medium: attribution.utmMedium || (attribution.referralCode ? "referral_code" : ""),
      code: attribution.referralCode,
      landingPath: landingPath.slice(0, 160),
      metadata: JSON.stringify({
        utmCampaign: attribution.utmCampaign,
        utmContent: attribution.utmContent,
        utmTerm: attribution.utmTerm,
      }),
    },
    select: { id: true },
  });
}
