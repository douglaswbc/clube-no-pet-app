import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { defaultPlans, priceFor } from "../src/lib/plans";
import { featureKeys } from "../src/lib/features";

/**
 * Semeia o catálogo inicial de planos, preços e permissões.
 * Idempotente: não sobrescreve valores já configurados pelo administrador e
 * não altera assinaturas existentes, apenas as vincula ao plano legado quando
 * ainda não possuem plano definido.
 */
async function main() {
  const useLegacyCheckout = process.env.PLANS_SEED_LEGACY_CHECKOUT === "true";
  const settings = useLegacyCheckout
    ? await prisma.legalSettings.findUnique({ where: { id: "default" } })
    : null;

  for (const definition of defaultPlans) {
    const existing = await prisma.plan.findUnique({ where: { slug: definition.slug } });
    const plan =
      existing ??
      (await prisma.plan.create({
        data: {
          slug: definition.slug,
          name: definition.name,
          description: definition.description,
          status: definition.status,
          visibility: definition.visibility,
          sortOrder: definition.sortOrder,
          highlight: definition.highlight,
          isDefault: definition.isDefault,
          petLimit: definition.petLimit,
          tutorLimit: definition.tutorLimit,
          storageMb: definition.storageMb,
          version: definition.version,
        },
      }));

    if (definition.isDefault && !plan.isDefault) {
      await prisma.plan.update({ where: { id: plan.id }, data: { isDefault: true } });
    }

    const currentFeatures = await prisma.planFeature.findMany({
      where: { planId: plan.id },
      select: { featureKey: true },
    });
    const existingKeys = new Set(currentFeatures.map((feature) => feature.featureKey));
    const missingFeatures = featureKeys.filter(
      (key) => definition.features[key].enabled && !existingKeys.has(key)
    );
    if (missingFeatures.length > 0) {
      await prisma.planFeature.createMany({
        data: missingFeatures.map((key) => ({
          planId: plan.id,
          featureKey: key,
          enabled: true,
          limitValue: definition.features[key].limit,
        })),
      });
    }

    for (const interval of ["month", "year"] as const) {
      const definitionPrice = priceFor(definition, interval);
      if (!definitionPrice) continue;
      const activePrice = await prisma.planPrice.findFirst({
        where: { planId: plan.id, interval, active: true },
        select: { id: true },
      });
      if (activePrice) continue;

      const checkoutUrl =
        interval === "month"
          ? settings?.checkoutMonthlyUrl || ""
          : settings?.checkoutAnnualUrl || "";
      await prisma.planPrice.create({
        data: {
          planId: plan.id,
          interval,
          amountCents: definitionPrice.amountCents,
          promotionalAmountCents: definitionPrice.promotionalAmountCents,
          checkoutUrl,
          provider: definitionPrice.provider,
          providerProductId: "",
          active: true,
          version: definitionPrice.version,
        },
      });
    }
  }

  const plus = await prisma.plan.findUnique({ where: { slug: "protecao-plus" } });
  if (plus) {
    const linked = await prisma.billingSubscription.updateMany({
      where: { planId: null, status: "active", paidUntil: { gt: new Date() } },
      data: {
        planId: plus.id,
        planSnapshotName: plus.name,
        planSnapshotInterval: "",
        planSnapshotPriceCents: 0,
        externalProductId: "",
      },
    });
    if (linked.count > 0) {
      console.log(`${linked.count} assinatura(s) existente(s) vinculada(s) ao ${plus.name}.`);
    }
  }

  const [plans, prices, features] = await Promise.all([
    prisma.plan.count(),
    prisma.planPrice.count(),
    prisma.planFeature.count(),
  ]);
  console.log(`Catálogo pronto: ${plans} planos, ${prices} preços, ${features} permissões.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
