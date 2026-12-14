import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { hotmartProvider } from "@/lib/hotmart";
import {
  defaultPlan,
  defaultPlanBySlug,
  getAllPlans,
  type PlanFeatureState,
  type PlanView,
} from "@/lib/plans";
import type { FeatureKey } from "@/lib/features";

const activeBillingStatuses = ["active", "canceled", "past_due"] as const;

export type PlanAccessSource = "free" | "subscription" | "grant" | "legacy";

export interface SubscriptionSignal {
  planId: string | null;
  status: string;
  paidUntil: Date | null;
}

export interface GrantSignal {
  planId: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

export interface PlanAccess {
  plan: PlanView;
  source: PlanAccessSource;
  sourceLabel: string;
  expiresAt: Date | null;
}

export interface Entitlements extends PlanAccess {
  features: Record<FeatureKey, PlanFeatureState>;
  petCount: number;
  petLimit: number;
  canCreatePet: boolean;
  hasPaidAccess: boolean;
}

export interface EntitlementUser {
  id: string;
  email: string;
  legacyMember: boolean;
}

const sourceLabels: Record<PlanAccessSource, string> = {
  free: "Plano gratuito",
  subscription: "Assinatura ativa",
  grant: "Acesso promocional",
  legacy: "Acesso preservado",
};

/**
 * Decide qual plano vale para o usuário. É intencionalmente puro para poder
 * ser testado sem banco e para que a regra seja a mesma em toda a aplicação.
 *
 * Ordem: acesso promocional ativo > assinatura vigente > conta antiga
 * preservada > plano gratuito.
 */
export function resolvePlanAccess(input: {
  plans: PlanView[];
  subscription?: SubscriptionSignal | null;
  grant?: GrantSignal | null;
  legacyMember?: boolean;
  now?: Date;
}): PlanAccess {
  const now = input.now ?? new Date();
  const plans = input.plans.length > 0 ? input.plans : [defaultPlan()];
  const fallback = plans.find((plan) => plan.isDefault) ?? defaultPlan();
  const byId = (id: string | null | undefined) => (id ? plans.find((plan) => plan.id === id) : undefined);

  const grant = input.grant;
  if (grant && !grant.revokedAt && grant.expiresAt > now) {
    const plan = byId(grant.planId);
    if (plan) {
      return { plan, source: "grant", sourceLabel: sourceLabels.grant, expiresAt: grant.expiresAt };
    }
  }

  const subscription = input.subscription;
  if (
    subscription &&
    subscription.paidUntil &&
    subscription.paidUntil > now &&
    (activeBillingStatuses as readonly string[]).includes(subscription.status)
  ) {
    // Assinantes anteriores ao catálogo de planos continuam no Proteção Plus.
    const plan = byId(subscription.planId) ?? defaultPlanBySlug("protecao-plus") ?? fallback;
    return {
      plan,
      source: "subscription",
      sourceLabel: sourceLabels.subscription,
      expiresAt: subscription.paidUntil,
    };
  }

  if (input.legacyMember) {
    const plan = defaultPlanBySlug("protecao-plus") ?? fallback;
    return { plan, source: "legacy", sourceLabel: sourceLabels.legacy, expiresAt: null };
  }

  return { plan: fallback, source: "free", sourceLabel: sourceLabels.free, expiresAt: null };
}

export function entitlementsFor(access: PlanAccess, petCount: number): Entitlements {
  return {
    ...access,
    features: access.plan.features,
    petCount,
    petLimit: access.plan.petLimit,
    canCreatePet: petCount < access.plan.petLimit,
    hasPaidAccess: access.source === "subscription" || access.source === "grant",
  };
}

export async function getUserEntitlements(
  user: EntitlementUser,
  db: Pick<Prisma.TransactionClient, "plan" | "billingSubscription" | "planGrant" | "pet"> = prisma,
): Promise<Entitlements> {
  const now = new Date();
  const [plans, subscription, grant, petCount] = await Promise.all([
    getAllPlans(db),
    db.billingSubscription.findFirst({
      where: {
        email: user.email,
        provider: hotmartProvider,
        status: { in: [...activeBillingStatuses] },
        paidUntil: { gt: now },
      },
      orderBy: { paidUntil: "desc" },
      select: { planId: true, status: true, paidUntil: true },
    }),
    db.planGrant.findFirst({
      where: { userId: user.id, revokedAt: null, expiresAt: { gt: now } },
      orderBy: { expiresAt: "desc" },
      select: { planId: true, expiresAt: true, revokedAt: true },
    }),
    db.pet.count({ where: { userId: user.id } }),
  ]);

  const entitlements = entitlementsFor(
    resolvePlanAccess({
      plans,
      subscription,
      grant,
      legacyMember: user.legacyMember,
      now,
    }),
    petCount
  );
  return { ...entitlements, canCreatePet: user.legacyMember || entitlements.canCreatePet };
}

export function hasFeature(entitlements: Entitlements, feature: FeatureKey): boolean {
  return entitlements.features[feature]?.enabled === true;
}

export function getFeatureLimit(entitlements: Entitlements, feature: FeatureKey): number | null {
  const state = entitlements.features[feature];
  return state?.enabled ? state.limit : null;
}

/** Resposta padrão para recursos premium bloqueados. */
export function featureRequired(feature: FeatureKey, entitlements: Entitlements) {
  return {
    error: "Este recurso faz parte de um plano superior.",
    code: "feature_required",
    feature,
    currentPlan: entitlements.plan.slug,
    upgradeUrl: "/app?tab=conta&upgrade=1",
  };
}

export function petLimitReached(entitlements: Entitlements) {
  return {
    error: `Seu plano ${entitlements.plan.name} permite ${entitlements.petLimit} ${
      entitlements.petLimit === 1 ? "pet" : "pets"
    }. Faça upgrade para cadastrar mais.`,
    code: "pet_limit_reached",
    currentPlan: entitlements.plan.slug,
    petLimit: entitlements.petLimit,
    upgradeUrl: "/app?tab=conta&upgrade=1",
  };
}
