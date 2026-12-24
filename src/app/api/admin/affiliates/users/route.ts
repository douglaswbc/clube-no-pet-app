import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** Busca curta de contas para vincular o responsável de um parceiro e corrigir vínculos. */
export async function GET(request: NextRequest) {
  if (!(await getAdminSession("affiliates.read"))) {
    return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  }
  const q = (new URL(request.url).searchParams.get("q") || "").trim();
  const users = await prisma.user.findMany({
    where: q ? { OR: [{ email: { contains: q.toLowerCase() } }, { nome: { contains: q } }] } : {},
    select: { id: true, nome: true, email: true },
    orderBy: { nome: "asc" },
    take: 20,
  });
  return NextResponse.json({ items: users }, { headers: { "Cache-Control": "private, no-store" } });
}
