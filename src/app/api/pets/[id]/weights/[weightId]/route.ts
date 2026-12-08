import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string; weightId: string }> };

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  const { id, weightId } = await context.params;
  const existing = await prisma.weightEntry.findFirst({
    where: { id: weightId, petId: id, pet: { userId: user.id } },
  });
  if (!existing) return NextResponse.json({ error: "Registro não encontrado." }, { status: 404 });

  await prisma.weightEntry.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
