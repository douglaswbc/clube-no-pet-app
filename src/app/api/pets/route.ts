import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { z } from "zod";
import { createPetSchema } from "@/lib/pet-form";
import { normalizeTutors, primaryTutor, tutorsSchema } from "@/lib/pet-tutor";
import { getUserEntitlements, petLimitReached } from "@/lib/entitlements";

const createPetWithTutorsSchema = createPetSchema.extend({
  tutors: tutorsSchema.optional(),
});

const tutorOrder = [{ isPrimary: "desc" as const }, { createdAt: "asc" as const }];

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const pets = await prisma.pet.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
    include: {
      tutors: { orderBy: tutorOrder },
      emergencyInfo: true,
      vaccinations: { orderBy: [{ date: "desc" }, { createdAt: "desc" }] },
      weights: { orderBy: { date: "asc" } },
    },
  });

  return NextResponse.json({ pets }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const body: unknown = await request.json().catch(() => null);
    const parsed = createPetWithTutorsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0].message,
          fieldErrors: z.flattenError(parsed.error).fieldErrors,
        },
        { status: 400 }
      );
    }

    const { tutors, ...petData } = parsed.data;
    const normalizedTutors = normalizeTutors(tutors, {
      name: user.nome,
      email: user.email,
      phone: petData.emergencyPhone,
      shareContact: false,
    });
    const primary = primaryTutor(normalizedTutors);

    const createPet = (db: Pick<typeof prisma, "pet">) => db.pet.create({
      data: {
        userId: user.id,
        ...petData,
        emergencyPhone: primary?.phone || petData.emergencyPhone || "",
        tutors: {
          create: normalizedTutors.map((tutor) => ({
            ...tutor,
            userId: tutor.isPrimary ? user.id : null,
          })),
        },
      },
      include: {
        tutors: { orderBy: tutorOrder },
        emergencyInfo: true,
        vaccinations: { orderBy: [{ date: "desc" }, { createdAt: "desc" }] },
        weights: { orderBy: { date: "asc" } },
      },
    });

    if (user.legacyMember) {
      const pet = await createPet(prisma);
      return NextResponse.json({ pet }, { status: 201 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const entitlements = await getUserEntitlements(user, tx);
      if (!entitlements.canCreatePet) return { error: petLimitReached(entitlements) };
      if (normalizedTutors.length > entitlements.plan.tutorLimit) {
        return { error: { error: `Seu plano permite até ${entitlements.plan.tutorLimit} responsáveis por pet.`, code: "tutor_limit_reached" } };
      }
      return { pet: await createPet(tx) };
    });

    return result.error
      ? NextResponse.json(result.error, { status: 403 })
      : NextResponse.json({ pet: result.pet }, { status: 201 });
  } catch (error) {
    console.error("Create pet error:", error);
    return NextResponse.json(
      { error: "Erro ao salvar pet." },
      { status: 500 }
    );
  }
}
