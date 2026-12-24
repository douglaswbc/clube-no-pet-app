import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getFeatureLimit, getUserEntitlements, hasFeature } from "@/lib/entitlements";
import { featureKeys } from "@/lib/features";
import { effectivePriceCents, getPublicPlans } from "@/lib/plans";
import { prisma } from "@/lib/prisma";

/** Plano atual, limites e catálogo usado na tela de conta. */
export async function GET() {
  if (process.env.FREEMIUM_PREVIEW_ENABLED !== "true") {
    return NextResponse.json({ error: "Catálogo de planos indisponível." }, { status: 404 });
  }

  const user = await getSessionUser({ allowRestricted: true });
  if (!user) {
    return NextResponse.json({ error: "Entre para consultar seu plano." }, { status: 401 });
  }

  const [entitlements, plans, subscription] = await Promise.all([
    getUserEntitlements(user),
    getPublicPlans(),
    prisma.billingSubscription.findFirst({
      where: { email: user.email, provider: "mercadopago" },
      orderBy: [{ paidUntil: "desc" }, { updatedAt: "desc" }],
      select: {
        id: true,
        planId: true,
        provider: true,
        status: true,
        paidUntil: true,
        planSnapshotName: true,
        planSnapshotInterval: true,
        planSnapshotPriceCents: true,
        pendingPlanId: true,
        pendingPlanInterval: true,
        pendingPlanPriceCents: true,
        pendingEffectiveAt: true,
      },
    }),
  ]);
  const history = subscription ? await prisma.billingEvent.findMany({
    where: { subscriptionId: subscription.id },
    orderBy: [{ eventAt: "desc" }, { receivedAt: "desc" }],
    take: 12,
    select: { type: true, eventAt: true },
  }) : [];
  const expectedPrice = plans.find((plan) => plan.id === subscription?.planId)?.prices.find(
    (price) => price.interval === subscription?.planSnapshotInterval
  );
  const offerDifference = subscription && subscription.planSnapshotPriceCents > 0 && expectedPrice
    && effectivePriceCents(expectedPrice) !== subscription.planSnapshotPriceCents
    ? { recorded: subscription.planSnapshotPriceCents, current: effectivePriceCents(expectedPrice) }
    : null;

  return NextResponse.json(
    {
      plan: entitlements.plan,
      source: entitlements.source,
      sourceLabel: entitlements.sourceLabel,
      expiresAt: entitlements.expiresAt?.toISOString() ?? null,
      hasPaidAccess: entitlements.hasPaidAccess,
      petCount: entitlements.petCount,
      petLimit: entitlements.petLimit,
      canCreatePet: entitlements.canCreatePet,
      features: entitlements.features,
      featureLimits: Object.fromEntries(
        featureKeys.map((key) => [
          key,
          { enabled: hasFeature(entitlements, key), limit: getFeatureLimit(entitlements, key) },
        ])
      ),
      legacyMember: user.legacyMember,
      plans: plans.map((plan) => ({
        ...plan,
        prices: plan.prices.map((price) => ({ ...price, amountCents: effectivePriceCents(price) })),
      })),
      subscription: subscription ? {
        planId: subscription.planId,
        provider: subscription.provider,
        status: subscription.status,
        paidUntil: subscription.paidUntil,
        planSnapshotName: subscription.planSnapshotName,
        planSnapshotInterval: subscription.planSnapshotInterval,
        planSnapshotPriceCents: subscription.planSnapshotPriceCents,
        pendingPlanId: subscription.pendingPlanId,
        pendingPlanInterval: subscription.pendingPlanInterval,
        pendingPlanPriceCents: subscription.pendingPlanPriceCents,
        pendingEffectiveAt: subscription.pendingEffectiveAt?.toISOString() ?? null,
      } : null,
      history,
      offerDifference,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
