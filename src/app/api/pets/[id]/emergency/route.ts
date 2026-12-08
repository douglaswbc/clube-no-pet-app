import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const emergencyInfoSchema = z.object({
  vetName: z.string("Informe o veterinário como texto.").trim().max(120, "Use até 120 caracteres.").default(""),
  vetClinic: z.string("Informe a clínica como texto.").trim().max(120, "Use até 120 caracteres.").default(""),
  vetPhone: z.string("Informe o telefone como texto.").trim().max(20, "Use até 20 caracteres.").default(""),
  microchip: z.string("Informe o microchip como texto.").trim().max(60, "Use até 60 caracteres.").default(""),
  bloodType: z.string("Informe o tipo sanguíneo como texto.").trim().max(20, "Use até 20 caracteres.").default(""),
  allergies: z.string("Informe as alergias como texto.").trim().max(500, "Use até 500 caracteres.").default(""),
  insurance: z.string("Informe o plano como texto.").trim().max(120, "Use até 120 caracteres.").default(""),
});

export async function PUT(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  const parsed = emergencyInfoSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const { id } = await context.params;
  const pet = await prisma.pet.findFirst({ where: { id, userId: user.id }, select: { id: true } });
  if (!pet) return NextResponse.json({ error: "Pet não encontrado." }, { status: 404 });

  const emergencyInfo = await prisma.petEmergencyInfo.upsert({
    where: { petId: pet.id },
    create: { petId: pet.id, ...parsed.data },
    update: parsed.data,
  });

  return NextResponse.json({ emergencyInfo });
}
