import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { adminPagination } from "@/lib/admin-pagination";
import { hotmartConfig, hotmartProvider, hotmartWebhookPath } from "@/lib/hotmart";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }

  const [{ subscriptions, pagination }, lastEvent] = await Promise.all([
    prisma.$transaction(async (tx) => {
      const where = { provider: hotmartProvider };
      const total = await tx.billingSubscription.count({ where });
      const pagination = adminPagination(total, request.nextUrl.searchParams.get("page"));
      const subscriptions = await tx.billingSubscription.findMany({
        where,
        orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
        skip: (pagination.page - 1) * pagination.pageSize,
        take: pagination.pageSize,
        select: { id: true, provider: true, email: true, status: true, paidUntil: true },
      });
      return { subscriptions, pagination };
    }),
    prisma.billingEvent.findFirst({
      where: { provider: hotmartProvider },
      orderBy: { receivedAt: "desc" },
      select: { type: true, receivedAt: true },
    }),
  ]);

  return NextResponse.json({
    subscriptions,
    ...pagination,
    lastEvent,
    configured: Boolean(hotmartConfig()),
    webhookPath: hotmartWebhookPath,
  });
}
