import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { featureRequired, getUserEntitlements, hasFeature } from "@/lib/entitlements";

const weightSchema = z.object({
  date: z.string("Informe a data.").trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe uma data válida."),
  weightKg: z.coerce.number("Informe o peso em kg.").positive("Informe um peso maior que zero.").max(200, "Informe um peso válido."),
  note: z.string("Informe a observação como texto.").trim().max(200, "Use até 200 caracteres.").default(""),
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

  const weights = await prisma.weightEntry.findMany({
    where: { petId: pet.id },
    orderBy: { date: "asc" },
  });
  return NextResponse.json({ weights });
}

export async function POST(request: NextRequest, context: RouteContext) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  const entitlements = await getUserEntitlements(user);
  if (!hasFeature(entitlements, "pet.weight")) {
    return NextResponse.json(featureRequired("pet.weight", entitlements), { status: 403 });
  }

  const parsed = weightSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const { id } = await context.params;
  const pet = await ownedPet(id, user.id);
  if (!pet) return NextResponse.json({ error: "Pet não encontrado." }, { status: 404 });

  const weightEntry = await prisma.weightEntry.create({
    data: { petId: pet.id, ...parsed.data },
  });
  return NextResponse.json({ weightEntry }, { status: 201 });
}
