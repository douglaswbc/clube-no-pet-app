import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sightingPreferencesSchema } from "@/lib/pet-sighting";

const noStore = { "Cache-Control": "no-store" } as const;

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: noStore });
  }

  const parsed = sightingPreferencesSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400, headers: noStore });
  }

  const { id } = await context.params;
  const pet = await prisma.pet.findFirst({ where: { id, userId: user.id }, select: { id: true } });
  if (!pet) {
    return NextResponse.json({ error: "Pet não encontrado." }, { status: 404, headers: noStore });
  }

  const updated = await prisma.pet.update({
    where: { id: pet.id },
    data: {
      notifySightingViews: parsed.data.notifyViews,
      notifySightingLocations: parsed.data.notifyLocations,
      notifySightingLostMode: parsed.data.notifyLostMode,
    },
    select: {
      notifySightingViews: true,
      notifySightingLocations: true,
      notifySightingLostMode: true,
    },
  });

  return NextResponse.json(
    {
      ok: true,
      preferences: {
        notifyViews: updated.notifySightingViews,
        notifyLocations: updated.notifySightingLocations,
        notifyLostMode: updated.notifySightingLostMode,
      },
    },
    { headers: noStore }
  );
}
