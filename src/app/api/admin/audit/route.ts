import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { adminPagination } from "@/lib/admin-pagination";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }

  const { logs, pagination } = await prisma.$transaction(async (tx) => {
    const total = await tx.adminAuditLog.count();
    const pagination = adminPagination(total, request.nextUrl.searchParams.get("page"));
    const logs = await tx.adminAuditLog.findMany({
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
