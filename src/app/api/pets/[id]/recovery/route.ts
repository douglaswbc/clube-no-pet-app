import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { recoveryDialNumber } from "@/lib/pet-recovery";

const recoverySettings = z.object({
  enabled: z.boolean(),
  shareAddress: z.boolean(),
  shareContact: z.boolean().optional(),
  shareEmergency: z.boolean().optional(),
  shareVaccines: z.boolean().optional(),
  shareNotes: z.boolean().optional(),
});

export async function PUT(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const settings = recoverySettings.safeParse(await request.json().catch(() => null));
  if (!settings.success) {
    return NextResponse.json({ error: "Configuração de identificação inválida." }, { status: 400 });
  }

  const { id } = await context.params;
  try {
    const result = await prisma.$transaction(async (tx) => {
      const pet = await tx.pet.findUnique({
        where: { id, userId: user.id },
        select: {
          recoveryToken: true,
          recoveryShareContact: true,
          recoveryShareEmergency: true,
          recoveryShareVaccines: true,
          recoveryShareNotes: true,
          emergencyPhone: true,
          tutors: { select: { phone: true, shareContact: true } },
        },
      });
      if (!pet) return null;

      const { enabled, shareAddress, shareContact, shareEmergency, shareVaccines, shareNotes } = settings.data;
      const hasShareablePhone = pet.tutors.length
        ? pet.tutors.some((tutor) => tutor.shareContact && recoveryDialNumber(tutor.phone))
        : Boolean(recoveryDialNumber(pet.emergencyPhone));
      if (enabled && shareContact && !hasShareablePhone) {
        return { error: "Cadastre um telefone de emergência válido no Identidade Digital Pet para compartilhar o contato." };
      }
      const updated = await tx.pet.update({
        where: { id, userId: user.id },
        data: {
          recoveryToken: enabled ? pet.recoveryToken ?? randomUUID() : null,
          recoveryShareAddress: enabled && shareAddress,
          recoveryShareContact: enabled && (shareContact ?? pet.recoveryShareContact),
          recoveryShareEmergency: enabled && (shareEmergency ?? pet.recoveryShareEmergency),
          recoveryShareVaccines: enabled && (shareVaccines ?? pet.recoveryShareVaccines),
          recoveryShareNotes: enabled && (shareNotes ?? pet.recoveryShareNotes),
        },
        include: {
          tutors: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
          emergencyInfo: true,
          vaccinations: { orderBy: [{ date: "desc" }, { createdAt: "desc" }] },
          weights: { orderBy: { date: "asc" } },
        },
      });
      return { pet: updated };
    });

    if (!result) return NextResponse.json({ error: "Pet não encontrado." }, { status: 404 });
    if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json(result);
  } catch (error) {
    console.error("Pet recovery settings error:", error);
    return NextResponse.json({ error: "Não foi possível atualizar o QR Code. Tente novamente." }, { status: 500 });
  }
}
