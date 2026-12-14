import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { recordAdminAction } from "@/lib/admin-audit";
import { canTransitionTagStatus, isTagStatus, tagStatusLabels } from "@/lib/tags";

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const admin = await getAdminSession("tags.write");
  if (!admin) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const { id } = await context.params;
  const body = await request.json().catch(() => null) as { status?: string; reason?: string; petId?: string | null; ownerEmail?: string | null } | null;
  const status = body?.status || "";
  const reason = String(body?.reason || "").trim();
  if (!isTagStatus(status)) return NextResponse.json({ error: "Status inválido." }, { status: 400 });
  if (reason.length < 3) return NextResponse.json({ error: "Informe o motivo da alteração." }, { status: 400 });

  const result = await prisma.$transaction(async (tx) => {
    const tag = await tx.tag.findUnique({ where: { id }, include: { pet: { select: { id: true, userId: true, name: true } }, owner: { select: { id: true, email: true } } } });
    if (!tag) return { error: "Tag não encontrada.", status: 404 as const };
    if (!canTransitionTagStatus(tag.status as typeof status, status)) {
      return { error: "Não é possível mudar de " + (tagStatusLabels[tag.status as typeof status] || tag.status) + " para " + tagStatusLabels[status] + ".", status: 409 as const };
    }

    let petId = body?.petId === undefined ? tag.petId : (body.petId || null);
    let ownerUserId = tag.ownerUserId;

    if (body?.ownerEmail !== undefined) {
      const email = String(body.ownerEmail || "").trim().toLowerCase();
      if (!email) {
        if (status === "linked" || status === "activated") return { error: "Informe o e-mail do titular para vincular/ativar a tag.", status: 400 as const };
        ownerUserId = null;
        petId = null;
      } else {
        const owner = await tx.user.findUnique({ where: { email }, select: { id: true, email: true } });
        if (!owner) return { error: "Usuário titular não encontrado.", status: 404 as const };
        if (tag.ownerUserId && tag.ownerUserId !== owner.id) {
          // Transferência administrativa explícita: exige motivo e fica auditada.
          await tx.tagEvent.create({ data: { tagId: id, type: "ownership_transfer_authorized", actorType: "admin", actorId: admin.email, summary: "Transferência administrativa autorizada. Motivo: " + reason.slice(0, 260) } });
        }
        ownerUserId = owner.id;
      }
    }

    if (status === "linked" && !petId) return { error: "Selecione um pet para vincular a tag.", status: 400 as const };
    if (petId) {
      const pet = await tx.pet.findUnique({ where: { id: petId }, select: { id: true, userId: true, name: true } });
      if (!pet) return { error: "Pet não encontrado.", status: 404 as const };
      if (ownerUserId && ownerUserId !== pet.userId) return { error: "O pet selecionado não pertence ao titular informado.", status: 409 as const };
      ownerUserId = pet.userId;
    }

    if (status === "replaced") {
      // Ao substituir, a tag antiga deixa de apontar para o pet.
      petId = null;
    }

    const updated = await tx.tag.update({
      where: { id },
      data: {
        status,
        petId: status === "linked" ? petId : (status === "activated" ? null : petId),
        ownerUserId: status === "revoked" ? null : ownerUserId,
        activatedAt: status === "activated" || status === "linked" ? (tag.activatedAt ?? new Date()) : tag.activatedAt,
        linkedAt: status === "linked" ? new Date() : (["activated", "blocked", "replaced", "revoked", "available", "distributed", "sold"].includes(status) ? null : tag.linkedAt),
        blockedAt: status === "blocked" ? new Date() : tag.blockedAt,
        events: { create: { type: "status_" + status, actorType: "admin", actorId: admin.email, summary: reason.slice(0, 300), metadata: JSON.stringify({ petId, ownerUserId }) } },
      },
      select: { id: true, status: true, petId: true, batchId: true, ownerUserId: true },
    });
    await tx.adminAuditLog.create({
      data: { adminEmail: admin.email, action: "tag_status_changed", targetType: "tag", targetId: id, summary: "Alterou status da tag para " + tagStatusLabels[status] + ": " + reason.slice(0, 200) },
    });
    return { tag: updated };
  });

  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status, headers: { "Cache-Control": "private, no-store" } });
  return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
}
