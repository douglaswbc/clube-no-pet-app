import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { activateTagSchema } from "@/lib/tag-schemas";
import { activateTagForUser } from "@/lib/tag-activation";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  const tags = await prisma.tag.findMany({
    where: { ownerUserId: user.id },
    orderBy: [{ updatedAt: "desc" }],
    select: { id: true, status: true, kind: true, publicToken: true, petId: true, activatedAt: true, linkedAt: true, blockedAt: true, createdAt: true, pet: { select: { id: true, name: true } } },
  });
  return NextResponse.json({ tags }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  const parsed = activateTagSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dados inválidos." }, { status: 400 });

  const result = await activateTagForUser(user.id, parsed.data);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status, headers: { "Cache-Control": "private, no-store" } });
  return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
}
