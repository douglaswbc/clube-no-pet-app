import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  const { id } = await context.params;
  const body = await request.json().catch(() => null) as { action?: string; petId?: string; reason?: string } | null;
  const action = body?.action;
  if (!action || !["unlink", "block", "relink", "request_replacement"].includes(action)) return NextResponse.json({ error: "Ação inválida." }, { status: 400 });

  const result = await prisma.$transaction(async (tx) => {
    const tag = await tx.tag.findUnique({ where: { id } });
    if (!tag || tag.ownerUserId !== user.id) return { error: "Tag não encontrada.", status: 404 as const };

    if (action === "block") {
      const updated = await tx.tag.update({
        where: { id },
        data: { status: "blocked", blockedAt: new Date(), petId: null, linkedAt: null, events: { create: { type: "blocked_by_owner", actorType: "user", actorId: user.id, summary: (body?.reason || "Bloqueada pelo tutor.").slice(0, 300) } } },
        select: { id: true, status: true },
      });
      return { tag: updated };
    }

    if (action === "unlink") {
      if (!["linked", "activated"].includes(tag.status)) return { error: "A tag não está vinculada.", status: 409 as const };
      const updated = await tx.tag.update({
        where: { id },
        data: { status: "activated", petId: null, linkedAt: null, events: { create: { type: "unlinked_by_owner", actorType: "user", actorId: user.id, summary: "Tag desvinculada pelo tutor." } } },
        select: { id: true, status: true },
      });
      return { tag: updated };
    }

    if (action === "request_replacement") {
      const updated = await tx.tag.update({
        where: { id },
        data: { events: { create: { type: "replacement_requested", actorType: "user", actorId: user.id, summary: (body?.reason || "Substituição solicitada pelo tutor.").slice(0, 300) } } },
        select: { id: true, status: true },
      });
      return { tag: updated };
    }

    if (action === "relink") {
      const petId = String(body?.petId || "");
      const pet = await tx.pet.findFirst({ where: { id: petId, userId: user.id }, select: { id: true, name: true } });
      if (!pet) return { error: "Pet não encontrado.", status: 404 as const };
      if (!["activated", "linked"].includes(tag.status)) return { error: "Ative a tag antes de vincular.", status: 409 as const };
      const updated = await tx.tag.update({
        where: { id },
        data: { status: "linked", petId: pet.id, linkedAt: new Date(), events: { create: { type: "relinked_by_owner", actorType: "user", actorId: user.id, summary: "Tag vinculada ao pet " + pet.name + " pelo tutor." } } },
        select: { id: true, status: true, petId: true },
      });
      return { tag: updated };
    }

    return { error: "Ação inválida.", status: 400 as const };
  });

  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status, headers: { "Cache-Control": "private, no-store" } });
  return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
}
