import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { adminPagination } from "@/lib/admin-pagination";
import { mercadopagoConfigured, mercadopagoProvider, mercadopagoWebhookPath } from "@/lib/mercadopago";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

const statuses = ["pending", "active", "canceled", "past_due", "refunded"];

export async function GET(request: NextRequest) {
  if (!(await getAdminSession("billing.read"))) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }

  const params = request.nextUrl.searchParams;
  const now = new Date();
  const inSevenDays = new Date(now.getTime() + 7 * 86_400_000);
  const search = params.get("q")?.trim().slice(0, 120);
  const statusParam = params.get("status");
  const expiringOnly = params.get("expiring") === "1";

  const providers = [mercadopagoProvider];
  const where: Prisma.BillingSubscriptionWhereInput = {
    provider: { in: providers },
    ...(search ? { email: { contains: search } } : {}),
    ...(statusParam && statuses.includes(statusParam) ? { status: statusParam } : {}),
    ...(expiringOnly ? { status: "active", paidUntil: { gt: now, lte: inSevenDays } } : {}),
  };

  const base = { provider: { in: providers } };
  const [{ subscriptions, pagination }, counts, lastEvent] = await Promise.all([
    prisma.$transaction(async (tx) => {
      const total = await tx.billingSubscription.count({ where });
      const pagination = adminPagination(total, params.get("page"));
      const subscriptions = await tx.billingSubscription.findMany({
        where,
        orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
        skip: (pagination.page - 1) * pagination.pageSize,
        take: pagination.pageSize,
        select: {
          id: true,
          provider: true,
          email: true,
          status: true,
          paidUntil: true,
          providerStatus: true,
          paymentStatus: true,
          paymentPeriodAt: true,
          eventAt: true,
          updatedAt: true,
        },
      });
      return { subscriptions, pagination };
    }),
    prisma.$transaction(async (tx) => {
      const [total, active, expiring, pending, canceled, refunded] = await Promise.all([
        tx.billingSubscription.count({ where: base }),
        tx.billingSubscription.count({ where: { ...base, status: "active", paidUntil: { gt: now } } }),
        tx.billingSubscription.count({ where: { ...base, status: "active", paidUntil: { gt: now, lte: inSevenDays } } }),
        tx.billingSubscription.count({ where: { ...base, status: { in: ["pending", "past_due"] } } }),
        tx.billingSubscription.count({ where: { ...base, status: "canceled" } }),
        tx.billingSubscription.count({ where: { ...base, status: "refunded" } }),
      ]);
      return { total, active, expiring, pending, canceled, refunded };
    }),
    prisma.billingEvent.findFirst({
      where: { provider: { in: providers } },
      orderBy: { receivedAt: "desc" },
      select: { type: true, receivedAt: true },
    }),
  ]);
  const mercadopagoReady = await mercadopagoConfigured();

  return NextResponse.json({
    subscriptions,
    ...pagination,
    counts,
    lastEvent,
    configured: mercadopagoReady,
    webhookPath: mercadopagoWebhookPath,
  }, { headers: { "Cache-Control": "no-store" } });
}
