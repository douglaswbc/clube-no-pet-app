import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { featureKeys, type FeatureKey } from "@/lib/features";

export type BillingInterval = "month" | "year";
export const billingIntervals: BillingInterval[] = ["month", "year"];

export interface PlanFeatureState {
  enabled: boolean;
  limit: number | null;
}

export interface PlanPriceView {
  id: string;
  interval: BillingInterval;
  amountCents: number;
  promotionalAmountCents: number | null;
  promotionStartsAt: string | null;
  promotionEndsAt: string | null;
  checkoutUrl: string;
  provider: string;
  providerProductId: string;
  version: number;
}

export interface PlanView {
  id: string;
  slug: string;
  name: string;
  description: string;
  status: string;
  visibility: string;
  sortOrder: number;
  highlight: boolean;
  isDefault: boolean;
  petLimit: number;
  tutorLimit: number;
  storageMb: number;
  version: number;
  features: Record<FeatureKey, PlanFeatureState>;
  prices: PlanPriceView[];
}

function emptyFeatures(): Record<FeatureKey, PlanFeatureState> {
  return Object.fromEntries(featureKeys.map((key) => [key, { enabled: false, limit: null }])) as Record<
    FeatureKey,
    PlanFeatureState
  >;
}

function withFeatures(enabled: FeatureKey[]): Record<FeatureKey, PlanFeatureState> {
  const features = emptyFeatures();
  for (const key of enabled) features[key] = { enabled: true, limit: null };
  return features;
}

/**
 * Planos padrão usados quando o banco ainda não foi semeado. Eles também
 * documentam a composição comercial inicial aprovada para validação.
 */
export const defaultPlans: PlanView[] = [
  {
    id: "default-essencial",
    slug: "essencial",
    name: "Essencial",
    description: "Identificação digital, QR Code e o essencial para proteger e encontrar seu pet.",
    status: "active",
    visibility: "public",
    sortOrder: 1,
    highlight: false,
    isDefault: true,
    petLimit: 1,
    tutorLimit: 1,
    storageMb: 50,
    version: 1,
    features: withFeatures([
      "pet.identity",
      "pet.qrcode",
      "pet.nfc",
      "pet.lost_mode",
      "pet.sighting.basic",
      "pet.emergency",
      "pet.vaccination.basic",
      "privacy.controls",
    ]),
    prices: [
      {
        id: "default-essencial-month",
        interval: "month",
        amountCents: 0,
        promotionalAmountCents: null,
        promotionStartsAt: null,
        promotionEndsAt: null,
        checkoutUrl: "",
        provider: "none",
        providerProductId: "",
        version: 1,
      },
    ],
  },
  {
    id: "default-protecao-plus",
    slug: "protecao-plus",
    name: "Proteção Plus",
    description: "Tudo do Essencial, com histórico completo, saúde, lembretes e notificações.",
    status: "active",
    visibility: "public",
    sortOrder: 2,
    highlight: true,
    isDefault: false,
    petLimit: 1,
    tutorLimit: 2,
    storageMb: 500,
    version: 1,
    features: withFeatures([
      "pet.identity",
      "pet.qrcode",
      "pet.nfc",
      "pet.lost_mode",
      "pet.sighting.basic",
      "pet.sighting.history",
      "pet.emergency",
      "pet.vaccination.basic",
      "pet.vaccination.advanced",
      "pet.weight",
      "pet.reminders",
      "pet.documents",
      "notification.push",
      "notification.preferences",
      "export.advanced",
      "privacy.controls",
    ]),
    prices: [
      {
        id: "default-protecao-plus-month",
        interval: "month",
        amountCents: 990,
        promotionalAmountCents: null,
        promotionStartsAt: null,
        promotionEndsAt: null,
        checkoutUrl: "",
        provider: "hotmart",
        providerProductId: "",
        version: 1,
      },
      {
        id: "default-protecao-plus-year",
        interval: "year",
        amountCents: 9700,
        promotionalAmountCents: null,
        promotionStartsAt: null,
        promotionEndsAt: null,
        checkoutUrl: "",
        provider: "hotmart",
        providerProductId: "",
        version: 1,
      },
    ],
  },
  {
    id: "default-familia-pet",
    slug: "familia-pet",
    name: "Família Pet",
    description: "Para quem cuida de mais de um pet, com gestão compartilhada entre responsáveis.",
    status: "active",
    visibility: "public",
    sortOrder: 3,
    highlight: false,
    isDefault: false,
    petLimit: 5,
    tutorLimit: 5,
    storageMb: 2000,
    version: 1,
    features: withFeatures([
      "pet.identity",
      "pet.qrcode",
      "pet.nfc",
      "pet.lost_mode",
      "pet.sighting.basic",
      "pet.sighting.history",
      "pet.emergency",
      "pet.vaccination.basic",
      "pet.vaccination.advanced",
      "pet.weight",
      "pet.reminders",
      "pet.documents",
      "pet.shared_access",
      "notification.push",
      "notification.preferences",
      "export.advanced",
      "privacy.controls",
    ]),
    prices: [
      {
        id: "default-familia-pet-month",
        interval: "month",
        amountCents: 1990,
        promotionalAmountCents: null,
        promotionStartsAt: null,
        promotionEndsAt: null,
        checkoutUrl: "",
        provider: "hotmart",
        providerProductId: "",
        version: 1,
      },
      {
        id: "default-familia-pet-year",
        interval: "year",
        amountCents: 19700,
        promotionalAmountCents: null,
        promotionStartsAt: null,
        promotionEndsAt: null,
        checkoutUrl: "",
        provider: "hotmart",
        providerProductId: "",
        version: 1,
      },
    ],
  },
];

export function defaultPlanBySlug(slug: string): PlanView | undefined {
  return defaultPlans.find((plan) => plan.slug === slug);
}

export function defaultPlan(): PlanView {
  return defaultPlans.find((plan) => plan.isDefault) ?? defaultPlans[0];
}

interface PlanRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  status: string;
  visibility: string;
  sortOrder: number;
  highlight: boolean;
  isDefault: boolean;
  petLimit: number;
  tutorLimit: number;
  storageMb: number;
  version: number;
  features: { featureKey: string; enabled: boolean; limitValue: number | null }[];
  prices: {
    id: string;
    interval: string;
    amountCents: number;
    promotionalAmountCents: number | null;
    promotionStartsAt: Date | null;
    promotionEndsAt: Date | null;
    checkoutUrl: string;
    provider: string;
    providerProductId: string;
    providerOfferCode: string;
    version: number;
  }[];
}

export function planFromRow(row: PlanRow, fallback?: PlanView): PlanView {
  const features = fallback ? { ...fallback.features } : emptyFeatures();
  if (row.features.length > 0) {
    for (const key of featureKeys) features[key] = { enabled: false, limit: null };
    for (const feature of row.features) {
      if (!(feature.featureKey in features)) continue;
      features[feature.featureKey as FeatureKey] = {
        enabled: feature.enabled,
        limit: feature.limitValue,
      };
    }
  }

  // Mantém apenas a versão mais recente e ativa de cada periodicidade.
  const latest = new Map<BillingInterval, PlanPriceView>();
  for (const price of row.prices) {
    if (price.interval !== "month" && price.interval !== "year") continue;
    const interval = price.interval;
    if (latest.has(interval)) continue;
    latest.set(interval, {
      id: price.id,
      interval,
      amountCents: price.amountCents,
      promotionalAmountCents: price.promotionalAmountCents,
      promotionStartsAt: price.promotionStartsAt?.toISOString() ?? null,
      promotionEndsAt: price.promotionEndsAt?.toISOString() ?? null,
      checkoutUrl: price.providerProductId && price.providerOfferCode ? price.checkoutUrl : "",
      provider: price.provider,
      providerProductId: price.providerProductId,
      version: price.version,
    });
  }

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    status: row.status,
    visibility: row.visibility,
    sortOrder: row.sortOrder,
    highlight: row.highlight,
    isDefault: row.isDefault,
    petLimit: row.petLimit,
    tutorLimit: row.tutorLimit,
    storageMb: row.storageMb,
    version: row.version,
    features,
    prices: [...latest.values()],
  };
}

const planInclude = {
  features: true,
  prices: {
    where: { active: true },
    orderBy: [{ version: "desc" as const }, { createdAt: "desc" as const }],
  },
};

/** Todos os planos (inclusive rascunhos e arquivados), para o painel. */
export async function getAllPlans(db: Pick<Prisma.TransactionClient, "plan"> = prisma): Promise<PlanView[]> {
  const rows = await db.plan.findMany({
    include: planInclude,
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  if (rows.length === 0) return defaultPlans;
  return rows.map((row) => planFromRow(row, defaultPlanBySlug(row.slug)));
}

/** Planos exibidos publicamente. */
export async function getPublicPlans(): Promise<PlanView[]> {
  const plans = await getAllPlans();
  const publicPlans = plans.filter(
    (plan) => plan.status === "active" && plan.visibility === "public"
  );
  return publicPlans.length > 0 ? publicPlans : defaultPlans;
}

export async function getPlanById(id: string): Promise<PlanView | null> {
  const plans = await getAllPlans();
  return plans.find((plan) => plan.id === id) ?? null;
}

export async function getDefaultPlan(): Promise<PlanView> {
  const plans = await getAllPlans();
  return plans.find((plan) => plan.isDefault) ?? defaultPlan();
}

export function effectivePriceCents(price: PlanPriceView, now = new Date()): number {
  const promo = price.promotionalAmountCents;
  if (promo === null || promo < 0) return price.amountCents;
  const starts = price.promotionStartsAt ? new Date(price.promotionStartsAt) : null;
  const ends = price.promotionEndsAt ? new Date(price.promotionEndsAt) : null;
  if (starts && starts > now) return price.amountCents;
  if (ends && ends < now) return price.amountCents;
  return promo;
}

export function priceFor(plan: PlanView, interval: BillingInterval): PlanPriceView | undefined {
  return plan.prices.find((price) => price.interval === interval);
}

export function planHasPrice(plan: PlanView): boolean {
  return plan.prices.some((price) => effectivePriceCents(price) > 0);
}

export function isPaidPlan(plan: PlanView): boolean {
  return plan.prices.some((price) => effectivePriceCents(price) > 0);
}

export function enabledFeatureKeys(plan: PlanView): FeatureKey[] {
  return featureKeys.filter((key) => plan.features[key].enabled);
}
