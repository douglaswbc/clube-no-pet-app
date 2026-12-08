import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { z } from "zod";
import { updatePetSchema } from "@/lib/pet-form";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.pet.findFirst({
    where: { id, userId: user.id },
  });

  if (!existing) {
    return NextResponse.json({ error: "Pet não encontrado." }, { status: 404 });
  }

  try {
    const body: unknown = await request.json().catch(() => null);
    const parsed = updatePetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0].message,
          fieldErrors: z.flattenError(parsed.error).fieldErrors,
        },
        { status: 400 }
      );
    }

    const pet = await prisma.pet.update({
      where: { id: existing.id },
      data: parsed.data,
    });

    return NextResponse.json({ pet });
  } catch (error) {
    console.error("Update pet error:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar pet." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.pet.findFirst({
    where: { id, userId: user.id },
  });

  if (!existing) {
    return NextResponse.json({ error: "Pet não encontrado." }, { status: 404 });
  }

  await prisma.pet.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
