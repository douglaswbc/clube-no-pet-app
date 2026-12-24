import { z } from "zod";

const empty = z.string().trim().max(500).optional().default("");
export const partnerSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome do parceiro.").max(120),
  slug: z.string().trim().max(80).optional().default(""),
  legalName: empty, cnpj: empty, category: empty, logoUrl: z.string().trim().max(500).url("URL do logo inválida.").optional().or(z.literal("")).default(""),
  description: z.string().trim().max(2000).optional().default(""),
  city: empty, state: z.string().trim().max(2).optional().default(""), address: empty,
  phone: empty, whatsapp: empty, website: z.string().trim().max(500).url("URL inválida.").optional().or(z.literal("")).default(""),
  instagram: empty, openingHours: empty,
  status: z.enum(["draft","active","suspended","archived"]).default("draft"),
  startedAt: z.string().trim().optional().default(""),
  contactName: empty, internalNotes: z.string().trim().max(4000).optional().default(""),
  referralCode: z.string().trim().max(32).optional().default(""),
  ownerUserId: z.string().trim().max(40).optional().default(""),
});

export const benefitSchema = z.object({
  partnerId: z.string().min(1),
  title: z.string().trim().min(2).max(140),
  description: z.string().trim().max(2000).optional().default(""),
  imageUrl: z.string().trim().max(500).url("URL inválida.").optional().or(z.literal("")).default(""),
  rules: z.string().trim().max(4000).optional().default(""),
  benefitType: z.enum(["discount_percent","discount_fixed","coupon","special_offer","plan","regional"]).default("discount_percent"),
  discountPercent: z.coerce.number().int().min(0).max(100).optional().nullable(),
  discountValueCents: z.coerce.number().int().min(0).max(100000000).optional().nullable(),
  promoCode: z.string().trim().max(60).optional().default(""),
  eligiblePlans: z.string().trim().max(200).optional().default("all"),
  city: empty, state: z.string().trim().max(2).optional().default(""),
  startsAt: z.string().trim().optional().default(""),
  endsAt: z.string().trim().optional().default(""),
  quantityTotal: z.coerce.number().int().min(0).max(1000000).optional().nullable(),
  limitPerUser: z.coerce.number().int().min(1).max(100).default(1),
  status: z.enum(["draft","active","inactive","expired","archived"]).default("draft"),
});
