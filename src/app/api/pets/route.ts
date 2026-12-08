import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { z } from "zod";
import { createPetSchema } from "@/lib/pet-form";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const pets = await prisma.pet.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({ pets });
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const body: unknown = await request.json().catch(() => null);
    const parsed = createPetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0].message,
          fieldErrors: z.flattenError(parsed.error).fieldErrors,
        },
        { status: 400 }
      );
    }

    const pet = await prisma.pet.create({
      data: { userId: user.id, ...parsed.data },
    });

    return NextResponse.json({ pet }, { status: 201 });
  } catch (error) {
    console.error("Create pet error:", error);
    return NextResponse.json(
      { error: "Erro ao salvar pet." },
      { status: 500 }
    );
  }
}
