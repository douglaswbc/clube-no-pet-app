import { NextRequest, NextResponse } from "next/server";
import { unlink } from "node:fs/promises";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { vaccinationAttachmentPath } from "@/lib/vaccination-attachment";

const vaccinationSchema = z.object({
  name: z.string("Informe o nome da vacina.").trim().min(1, "Informe o nome da vacina.").max(120, "Use até 120 caracteres."),
  date: z.string("Informe a data como texto.").trim().max(10).default(""),
  nextDueDate: z.string("Informe a próxima dose como texto.").trim().max(10).default(""),
  vetName: z.string("Informe o veterinário como texto.").trim().max(120, "Use até 120 caracteres.").default(""),
  notes: z.string("Informe as observações como texto.").trim().max(500, "Use até 500 caracteres.").default(""),
}).partial();

type RouteContext = { params: Promise<{ id: string; vaccinationId: string }> };

async function findVaccination(petId: string, vaccinationId: string, userId: string) {
  return prisma.vaccination.findFirst({
    where: { id: vaccinationId, petId, pet: { userId } },
  });
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  const { id, vaccinationId } = await context.params;
  const existing = await findVaccination(id, vaccinationId, user.id);
  if (!existing) return NextResponse.json({ error: "Vacina não encontrada." }, { status: 404 });

  const parsed = vaccinationSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const vaccination = await prisma.vaccination.update({
    where: { id: existing.id },
    data: parsed.data,
  });
  return NextResponse.json({ vaccination });
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  const { id, vaccinationId } = await context.params;
  const existing = await findVaccination(id, vaccinationId, user.id);
  if (!existing) return NextResponse.json({ error: "Vacina não encontrada." }, { status: 404 });

  await prisma.vaccination.delete({ where: { id: existing.id } });
  if (existing.attachmentPath) {
    await unlink(vaccinationAttachmentPath(existing.attachmentPath)).catch(() => undefined);
  }
  return NextResponse.json({ ok: true });
}
