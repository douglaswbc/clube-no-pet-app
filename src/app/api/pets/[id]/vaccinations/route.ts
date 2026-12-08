import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const vaccinationSchema = z.object({
  name: z.string("Informe o nome da vacina.").trim().min(1, "Informe o nome da vacina.").max(120, "Use até 120 caracteres."),
  date: z.string("Informe a data como texto.").trim().max(10).default(""),
  nextDueDate: z.string("Informe a próxima dose como texto.").trim().max(10).default(""),
  vetName: z.string("Informe o veterinário como texto.").trim().max(120, "Use até 120 caracteres.").default(""),
  notes: z.string("Informe as observações como texto.").trim().max(500, "Use até 500 caracteres.").default(""),
});

type RouteContext = { params: Promise<{ id: string }> };

async function ownedPet(id: string, userId: string) {
  return prisma.pet.findFirst({ where: { id, userId }, select: { id: true } });
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  const { id } = await context.params;
  const pet = await ownedPet(id, user.id);
  if (!pet) return NextResponse.json({ error: "Pet não encontrado." }, { status: 404 });

  const vaccinations = await prisma.vaccination.findMany({
    where: { petId: pet.id },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
  });
  return NextResponse.json({ vaccinations });
}

export async function POST(request: NextRequest, context: RouteContext) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  const parsed = vaccinationSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const { id } = await context.params;
  const pet = await ownedPet(id, user.id);
  if (!pet) return NextResponse.json({ error: "Pet não encontrado." }, { status: 404 });

  const vaccination = await prisma.vaccination.create({
    data: { petId: pet.id, ...parsed.data },
  });

  return NextResponse.json({ vaccination }, { status: 201 });
}
