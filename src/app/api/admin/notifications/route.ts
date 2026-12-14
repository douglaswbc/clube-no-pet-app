import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/admin-auth";
import { recordAdminAction } from "@/lib/admin-audit";
import { adminDate, adminDateRange } from "@/lib/admin-filters";
import { adminPagination } from "@/lib/admin-pagination";
import { prisma } from "@/lib/prisma";
import { retryNotificationLog } from "@/lib/notifications";

export const dynamic = "force-dynamic";

const filters = z
  .object({
    channel: z.string().trim().max(20).default(""),
    category: z.string().trim().max(40).default(""),
    kind: z.string().trim().max(20).default(""),
    status: z.string().trim().max(30).default(""),
    q: z.string().trim().max(120).default(""),
    from: adminDate,
    to: adminDate,
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to);

const retrySchema = z.object({
  action: z.literal("retry"),
  id: z.string().trim().min(1).max(64),
});

/**
 * Central administrativa de notificações.
 *
 * Lista apenas metadados operacionais: destinatário mascarado, assunto, canal,
 * status e erro. Não retorna corpo com dados de terceiros nem coordenadas.
 */
export async function GET(request: NextRequest) {
  if (!(await getAdminSession("communication.read"))) {
    return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  }

  const parsed = filters.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) {
    return NextResponse.json({ error: "Confira os filtros e o período." }, { status: 400 });
  }
  const { channel, category, kind, status, q, from, to } = parsed.data;

  const where = {
    ...(channel ? { channel } : {}),
    ...(category ? { category } : {}),
    ...(kind ? { kind } : {}),
    ...(status ? { status } : {}),
    ...(q
      ? {
          OR: [
            { recipient: { contains: q } },
            { title: { contains: q } },
            { template: { contains: q } },
            { user: { email: { contains: q } } },
            { user: { nome: { contains: q } } },
          ],
        }
      : {}),
    createdAt: adminDateRange(from, to),
  };

  const { items, pagination, counts } = await prisma.$transaction(async (tx) => {
    const total = await tx.notificationLog.count({ where });
    const pagination = adminPagination(total, request.nextUrl.searchParams.get("page"));
    const items = await tx.notificationLog.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (pagination.page - 1) * pagination.pageSize,
      take: pagination.pageSize,
      select: {
        id: true,
        channel: true,
        category: true,
        kind: true,
        template: true,
        title: true,
        status: true,
        provider: true,
        recipient: true,
        attempts: true,
        error: true,
        costCents: true,
        createdAt: true,
        sentAt: true,
        deliveredAt: true,
        user: { select: { id: true, nome: true } },
      },
    });
    const grouped = await tx.notificationLog.groupBy({
      by: ["status"],
      where,
      _count: { _all: true },
    });
    return {
      items,
      pagination,
      counts: Object.fromEntries(grouped.map((row) => [row.status, row._count._all])),
    };
  });

  return NextResponse.json(
    { items, counts, ...pagination },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(request: NextRequest) {
  const admin = await getAdminSession("communication.write");
  if (!admin) {
    return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
  }

  const parsed = retrySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Informe o registro que deseja reprocessar." }, { status: 400 });
  }

  const result = await retryNotificationLog(parsed.data.id);
  await recordAdminAction({
    adminEmail: admin.email,
    action: "notification_retry",
    targetType: "notification_log",
    targetId: parsed.data.id,
    summary: result.ok
      ? `Reprocessou uma notificação (${result.status ?? "enviada"}).`
      : `Tentativa de reprocessar notificação recusada: ${result.error ?? "erro desconhecido"}.`,
  });

  if (!result.ok) return NextResponse.json({ error: result.error || "Não foi possível reprocessar." }, { status: 409 });
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
