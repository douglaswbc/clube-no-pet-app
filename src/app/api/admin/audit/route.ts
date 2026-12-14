import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { adminPagination } from "@/lib/admin-pagination";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { adminDate, adminDateRange } from "@/lib/admin-filters";

const filters = z.object({
  admin: z.string().trim().max(120).default(""), action: z.string().trim().max(100).default(""),
  target: z.string().trim().max(191).default(""), from: adminDate, to: adminDate,
}).refine((value) => !value.from || !value.to || value.from <= value.to);

export async function GET(request: NextRequest) {
  if (!(await getAdminSession("audit.read"))) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }

  const parsed = filters.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: "Confira os filtros e o período." }, { status: 400 });
  const { admin, action, target, from, to } = parsed.data;
  const where = {
    ...(admin ? { adminEmail: { contains: admin } } : {}),
    ...(action ? { action } : {}),
    ...(target ? { targetId: target } : {}),
    createdAt: adminDateRange(from,to),
  };
  const { logs, pagination } = await prisma.$transaction(async (tx) => {
    const total = await tx.adminAuditLog.count({ where });
    const pagination = adminPagination(total, request.nextUrl.searchParams.get("page"));
    const logs = await tx.adminAuditLog.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (pagination.page - 1) * pagination.pageSize,
      take: pagination.pageSize,
      select: {
        id: true,
        adminEmail: true,
        action: true,
        targetType: true,
        targetId: true,
        summary: true,
        createdAt: true,
      },
    });
    return { logs, pagination };
  });

  return NextResponse.json({ logs, ...pagination }, {
    headers: { "Cache-Control": "no-store" },
  });
}
