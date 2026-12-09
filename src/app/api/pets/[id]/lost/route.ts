import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const lostModeSchema = z.object({
  lostMode: z.boolean(),
  lostSince: z.string("Informe a data como texto.").trim().max(10).default(""),
  lostMessage: z.string("Informe a mensagem como texto.").trim().max(500, "Use até 500 caracteres.").default(""),
  lastSeenAt: z.string("Informe o local como texto.").trim().max(200, "Use até 200 caracteres.").default(""),
  lastSeenNote: z.string("Informe a observação como texto.").trim().max(500, "Use até 500 caracteres.").default(""),
  lastSeenMapUrl: z.string("Informe o link do mapa como texto.").trim().max(500, "Use até 500 caracteres.")
    .refine((value) => !value || /^https:\/\//.test(value), "Use um link https válido."),
});

export async function PUT(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  const parsed = lostModeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const { id } = await context.params;
  const existing = await prisma.pet.findFirst({ where: { id, userId: user.id } });
  if (!existing) return NextResponse.json({ error: "Pet não encontrado." }, { status: 404 });

  const pet = await prisma.pet.update({
    where: { id: existing.id },
    data: {
      ...parsed.data,
      lostSince: parsed.data.lostMode
        ? parsed.data.lostSince || existing.lostSince || new Date().toISOString().slice(0, 10)
        : "",
    },
    include: {
      tutors: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
      emergencyInfo: true,
      vaccinations: { orderBy: [{ date: "desc" }, { createdAt: "desc" }] },
      weights: { orderBy: { date: "asc" } },
    },
  });

  return NextResponse.json({ pet });
}
