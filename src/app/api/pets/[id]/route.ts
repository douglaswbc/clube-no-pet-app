import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { z } from "zod";
import { updatePetSchema } from "@/lib/pet-form";
import { normalizeTutors, primaryTutor, tutorsSchema } from "@/lib/pet-tutor";
import { deleteVaccinationFiles, listPetAttachmentFiles } from "@/lib/vaccination-storage";
import { getUserEntitlements } from "@/lib/entitlements";

const updatePetWithTutorsSchema = updatePetSchema.extend({
  tutors: tutorsSchema.optional(),
});

const tutorOrder = [{ isPrimary: "desc" as const }, { createdAt: "asc" as const }];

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
    include: { tutors: { orderBy: tutorOrder } },
  });

  if (!existing) {
    return NextResponse.json({ error: "Pet não encontrado." }, { status: 404 });
  }

  try {
    const body: unknown = await request.json().catch(() => null);
    const parsed = updatePetWithTutorsSchema.safeParse(body);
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
    const normalizedTutors = tutors
      ? normalizeTutors(tutors, {
          name: user.nome,
          email: user.email,
          phone: petData.emergencyPhone ?? existing.emergencyPhone,
          shareContact: existing.recoveryShareContact,
        })
      : undefined;
    const primary = normalizedTutors ? primaryTutor(normalizedTutors) : undefined;

    const pet = await prisma.$transaction(async (tx) => {
      if (!user.legacyMember && normalizedTutors && normalizedTutors.length > existing.tutors.length) {
        const { plan } = await getUserEntitlements(user, tx);
        if (normalizedTutors.length > plan.tutorLimit) return null;
      }
      await tx.pet.update({
        where: { id: existing.id },
        data: {
          ...petData,
          ...(primary
            ? { emergencyPhone: primary.phone || petData.emergencyPhone || existing.emergencyPhone }
            : {}),
        },
      });

      if (normalizedTutors) {
        await tx.petTutor.deleteMany({ where: { petId: existing.id } });
        for (const tutor of normalizedTutors) {
          await tx.petTutor.create({
            data: {
              petId: existing.id,
              ...tutor,
              userId: tutor.isPrimary ? user.id : null,
            },
          });
        }
      } else if (petData.emergencyPhone !== undefined) {
        const currentPrimary = existing.tutors.find((tutor) => tutor.isPrimary) ?? existing.tutors[0];
        if (currentPrimary) {
          await tx.petTutor.update({
            where: { id: currentPrimary.id },
            data: { phone: petData.emergencyPhone },
          });
        }
      }

      return tx.pet.findUniqueOrThrow({
        where: { id: existing.id },
        include: {
          tutors: { orderBy: tutorOrder },
          emergencyInfo: true,
          vaccinations: { orderBy: [{ date: "desc" }, { createdAt: "desc" }] },
          weights: { orderBy: { date: "asc" } },
        },
      });
    });

    return pet
      ? NextResponse.json({ pet })
      : NextResponse.json({ error: "Limite de responsáveis do seu plano atingido.", code: "tutor_limit_reached" }, { status: 403 });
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

  const attachments = await listPetAttachmentFiles(existing.id);
  await prisma.pet.delete({ where: { id: existing.id } });
  await deleteVaccinationFiles(attachments);
  return NextResponse.json({ ok: true });
}
