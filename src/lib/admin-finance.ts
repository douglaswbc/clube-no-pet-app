import { prisma } from "@/lib/prisma";
import { normalizedRevenue } from "@/lib/admin-metrics";

/** Os snapshots permitem medir recorrência atual, não movimentação de caixa histórica. */
export async function adminFinance() {
  const now = new Date();
  const rows = await prisma.billingSubscription.findMany({
    where: { status: "active", providerStatus: "authorized", paidUntil: { gt: now } },
    select: { provider: true, planSnapshotName: true, planSnapshotInterval: true, planSnapshotPriceCents: true, email: true },
  });
  const groups = new Map<string, typeof rows>();
  for (const row of rows) {
    const key = JSON.stringify([row.provider, row.planSnapshotName || "Plano não identificado"]);
    const group = groups.get(key) ?? []; group.push(row); groups.set(key, group);
  }
  const revenue = normalizedRevenue(rows.map(row => ({ ...row, count: 1 })));
  const payingUsers = new Set(rows.filter(row => row.email && row.planSnapshotPriceCents > 0 && ["month", "year"].includes(row.planSnapshotInterval)).map(row => row.email)).size;
  const unknownOwners = rows.filter(row => !row.email).length;
  const states = await prisma.billingSubscription.groupBy({ by: ["status", "paymentStatus"], _count: true });
  return {
    generatedAt: now, revenue, payingUsers, unknownOwners,
    arpuCents: payingUsers && !unknownOwners && !revenue.unknown ? Math.round(revenue.monthlyCents / payingUsers) : null,
    groups: [...groups.entries()].map(([key, group]) => {
      const [provider, plan] = JSON.parse(key) as [string, string];
      return { provider, plan, ...normalizedRevenue(group.map(row => ({ ...row, count: 1 }))) };
    }),
    states: states.map(row => ({ status: row.status, paymentStatus: row.paymentStatus, count: row._count })),
  };
}
