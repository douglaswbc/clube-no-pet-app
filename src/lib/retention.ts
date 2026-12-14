import { prisma } from "@/lib/prisma";
import { dispatchNotification } from "@/lib/notifications";
import { planRetentionNudge } from "@/lib/retention-plan";

export type { RetentionNudge, RetentionPetSignals, RetentionSignals } from "@/lib/retention-plan";
export { planRetentionNudge } from "@/lib/retention-plan";

export interface RetentionRunResult {
  ok: boolean;
  error?: string;
  checkedUsers: number;
  planned: number;
  delivered: number;
  skipped: number;
  failed: number;
  byKind: Record<string, number>;
}

const batchSize = 200;

/**
 * Executa a rotina de retenção. O cron chama esta função diariamente; o dedupe
 * mensal evita repetição e o limite de um lembrete por conta evita excesso.
 *
 * As contas são percorridas em lotes para que nenhuma fique de fora em bases
 * maiores. Cada lote busca apenas as assinaturas e os resgates das contas
 * envolvidas.
 */
export async function runRetentionNudges(): Promise<RetentionRunResult> {
  const result: RetentionRunResult = {
    ok: true,
    checkedUsers: 0,
    planned: 0,
    delivered: 0,
    skipped: 0,
    failed: 0,
    byKind: {},
  };

  try {
    const now = new Date();
    const activeBenefits = await prisma.benefit.count({
      where: {
        status: "active",
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
        ],
      },
    });

    let cursor: string | undefined;
    do {
      const users = await prisma.user.findMany({
        where: { pets: { some: {} } },
        orderBy: { id: "asc" },
        take: batchSize,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        select: {
          id: true,
          nome: true,
          email: true,
          pets: {
            select: {
              id: true,
              name: true,
              birthDate: true,
              weight: true,
              emergencyPhone: true,
              tags: { select: { status: true } },
              _count: { select: { vaccinations: true, weights: true } },
            },
          },
        },
      });
      if (users.length === 0) break;
      cursor = users[users.length - 1].id;
      result.checkedUsers += users.length;

      const [subscriptions, redemptions] = await Promise.all([
        prisma.billingSubscription.findMany({
          where: {
            email: { in: users.map((user) => user.email) },
            status: "active",
            paidUntil: { gte: now },
          },
          select: { email: true, paidUntil: true },
          orderBy: { paidUntil: "asc" },
        }),
        prisma.benefitRedemption.groupBy({
          by: ["userId"],
          where: { userId: { in: users.map((user) => user.id) }, status: "confirmed" },
          _count: { _all: true },
        }),
      ]);
      const renewalByEmail = new Map<string, Date>();
      for (const subscription of subscriptions) {
        if (!subscription.email || !subscription.paidUntil) continue;
        if (!renewalByEmail.has(subscription.email)) renewalByEmail.set(subscription.email, subscription.paidUntil);
      }
      const redemptionsByUser = new Map(redemptions.map((row) => [row.userId, row._count._all]));

      for (const user of users) {
        const nudge = planRetentionNudge(
          {
            userId: user.id,
            nome: user.nome,
            email: user.email,
            subscriptionRenewsAt: renewalByEmail.get(user.email) ?? null,
            pets: user.pets.map((pet) => ({
              id: pet.id,
              name: pet.name,
              birthDate: pet.birthDate,
              weight: pet.weight,
              emergencyPhone: pet.emergencyPhone,
              tags: pet.tags.map((tag) => tag.status),
              vaccinations: pet._count.vaccinations,
              weights: pet._count.weights,
            })),
            benefitsAvailable: activeBenefits,
            redemptions: redemptionsByUser.get(user.id) ?? 0,
          },
          now
        );
        if (!nudge) continue;
        result.planned += 1;
        result.byKind[nudge.key] = (result.byKind[nudge.key] ?? 0) + 1;

        const sent = await dispatchNotification({
          userId: user.id,
          category: nudge.category,
          kind: nudge.kind,
          templateKey: nudge.templateKey,
          title: nudge.title,
          body: nudge.body,
          url: nudge.url,
          dedupeKey: nudge.dedupeKey,
          source: "retention",
          variables: nudge.variables,
        });
        result.delivered += sent.delivered.length;
        result.skipped += sent.skipped.length;
        result.failed += sent.failed.length;
      }
    } while (cursor);

    return result;
  } catch (error) {
    console.error("Falha ao executar a rotina de retenção.", error);
    return {
      ...result,
      ok: false,
      error: "Não foi possível concluir a rotina de retenção.",
    };
  }
}
