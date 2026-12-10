import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sightingMapUrl } from "@/lib/pet-sighting";

const noStore = { "Cache-Control": "no-store" } as const;

const confirmSchema = z.object({
  action: z.literal("confirm_last_seen", "Ação inválida."),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string; sightingId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: noStore });
  }

  const parsed = confirmSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400, headers: noStore });
  }

  const { id, sightingId } = await context.params;
  const sighting = await prisma.petSighting.findFirst({
    where: { id: sightingId, pet: { id, userId: user.id } },
    select: {
      id: true,
      petId: true,
      latitude: true,
      longitude: true,
      accuracy: true,
      locationNote: true,
      locationSharedAt: true,
    },
  });

  if (!sighting) {
    return NextResponse.json({ error: "Avistamento não encontrado." }, { status: 404, headers: noStore });
  }

  const latitude = sighting.latitude;
  const longitude = sighting.longitude;
  const hasCoordinates = latitude !== null && longitude !== null;
  if (!hasCoordinates && !sighting.locationNote) {
    return NextResponse.json(
      { error: "Este registro não possui uma localização para confirmar." },
      { status: 400, headers: noStore }
    );
  }

  const coordinateText = latitude !== null && longitude !== null
    ? `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
    : "";
  const coordinateMapUrl = latitude !== null && longitude !== null
    ? sightingMapUrl(latitude, longitude)
    : "";

  const confirmedAt = new Date();
  const when = (sighting.locationSharedAt ?? confirmedAt).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
    timeStyle: "short",
  });
  const accuracyNote = sighting.accuracy !== null
    ? ` Precisão estimada: ${Math.round(sighting.accuracy)} m.`
    : "";

  const [confirmed, pet] = await prisma.$transaction([
    prisma.petSighting.update({
      where: { id: sighting.id },
      data: { confirmedAt },
      select: { id: true, confirmedAt: true },
    }),
    prisma.pet.update({
      where: { id: sighting.petId },
      data: coordinateText
        ? {
            lastSeenAt: coordinateText,
            lastSeenNote: `Avistamento confirmado pelo tutor em ${when}.${accuracyNote}`,
            lastSeenMapUrl: coordinateMapUrl,
          }
        : {
            lastSeenAt: sighting.locationNote.slice(0, 200),
            lastSeenNote: `Avistamento confirmado pelo tutor em ${when}.`,
            lastSeenMapUrl: "",
          },
      include: {
        tutors: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
        emergencyInfo: true,
        vaccinations: { orderBy: [{ date: "desc" }, { createdAt: "desc" }] },
        weights: { orderBy: { date: "asc" } },
      },
    }),
  ]);

  return NextResponse.json({ sighting: confirmed, pet }, { headers: noStore });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string; sightingId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: noStore });
  }

  const { id, sightingId } = await context.params;
  const sighting = await prisma.petSighting.findFirst({
    where: { id: sightingId, pet: { id, userId: user.id } },
    select: { id: true },
  });
  if (!sighting) {
    return NextResponse.json({ error: "Avistamento não encontrado." }, { status: 404, headers: noStore });
  }

  await prisma.petSighting.delete({ where: { id: sighting.id } });
  return NextResponse.json({ ok: true }, { headers: noStore });
}
