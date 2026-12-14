import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { metricsPeriod, normalizedRevenue } from "@/lib/admin-metrics";
import { todayInSaoPaulo } from "@/lib/sao-paulo-date";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  if (!(await getAdminSession("metrics.read"))) return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  const now = new Date();
  const period = metricsPeriod(request.nextUrl.searchParams, now);
  if (!period)
    return NextResponse.json(
      { error: "Informe um período válido de até 366 dias, sem datas futuras." },
      { status: 400 },
    );
  const data = await prisma.$transaction(async (tx) => {
    const [users, pets, expired, recurring] = await Promise.all([
      tx.user.groupBy({ by: ["createdAt"], where: { createdAt: period.range }, _count: true }),
      tx.pet.groupBy({ by: ["createdAt"], where: { createdAt: period.range }, _count: true }),
      tx.billingSubscription.count({
        where: { paidUntil: { lte: now }, status: { in: ["active", "canceled", "past_due", "expired"] } },
      }),
      tx.billingSubscription.groupBy({
        by: ["planSnapshotInterval", "planSnapshotPriceCents"],
        where: { status: "active", paidUntil: { gt: now }, providerStatus: "authorized" },
        _count: true,
      }),
    ]);
    const days = new Map<string, { date: string; users: number; pets: number }>();
    for (
      let cursor = new Date(`${period.from}T12:00:00Z`);
      cursor.toISOString().slice(0, 10) <= period.to;
      cursor = new Date(cursor.getTime() + 86_400_000)
    ) {
      const date = cursor.toISOString().slice(0, 10);
      days.set(date, { date, users: 0, pets: 0 });
    }
    for (const row of users) {
      const day = days.get(todayInSaoPaulo(row.createdAt));
      if (day) day.users += row._count;
    }
    for (const row of pets) {
      const day = days.get(todayInSaoPaulo(row.createdAt));
      if (day) day.pets += row._count;
    }
    return {
      days: [...days.values()],
      expired,
      revenue: normalizedRevenue(recurring.map((row) => ({ ...row, count: row._count }))),
    };
  });
  return NextResponse.json(
    { ...data, from: period.from, to: period.to, generatedAt: now },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
