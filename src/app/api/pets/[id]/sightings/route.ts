import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SIGHTING_PAGE_SIZE, isSightingStatus } from "@/lib/pet-sighting";

const noStore = { "Cache-Control": "no-store" } as const;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401, headers: noStore });
  }

  const { id } = await context.params;
  const pet = await prisma.pet.findFirst({
    where: { id, userId: user.id },
    select: {
      id: true,
      lostMode: true,
      notifySightingViews: true,
      notifySightingLocations: true,
      notifySightingLostMode: true,
    },
  });
  if (!pet) {
    return NextResponse.json({ error: "Pet não encontrado." }, { status: 404, headers: noStore });
  }

  const requestedPage = Number(request.nextUrl.searchParams.get("page") || 1);
  const safePage = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  const sharedStatuses = ["location_shared", "manual_location"];
  const [total, totalShared, lastAccess, lastLocation] = await Promise.all([
    prisma.petSighting.count({ where: { petId: pet.id } }),
    prisma.petSighting.count({ where: { petId: pet.id, status: { in: sharedStatuses } } }),
    prisma.petSighting.findFirst({
      where: { petId: pet.id },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
    prisma.petSighting.findFirst({
      where: { petId: pet.id, status: { in: sharedStatuses } },
      orderBy: [{ locationSharedAt: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        status: true,
        latitude: true,
        longitude: true,
        accuracy: true,
        locationNote: true,
        locationSharedAt: true,
        createdAt: true,
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / SIGHTING_PAGE_SIZE));
  const page = Math.min(safePage, totalPages);

  const rows = await prisma.petSighting.findMany({
    where: { petId: pet.id },
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * SIGHTING_PAGE_SIZE,
    take: SIGHTING_PAGE_SIZE,
    select: {
      id: true,
      status: true,
      source: true,
      latitude: true,
      longitude: true,
      accuracy: true,
      locationNote: true,
      confirmedAt: true,
      createdAt: true,
      locationSharedAt: true,
      notificationSentAt: true,
    },
  });

  return NextResponse.json(
    {
      summary: {
        totalAccesses: total,
        totalShared,
        lastAccessAt: lastAccess?.createdAt ?? null,
        lastLocation,
        lostMode: pet.lostMode,
        preferences: {
          notifyViews: pet.notifySightingViews,
          notifyLocations: pet.notifySightingLocations,
          notifyLostMode: pet.notifySightingLostMode,
        },
      },
      sightings: rows.map((row) => ({
        ...row,
        status: isSightingStatus(row.status) ? row.status : "viewed",
        hasLocation: row.latitude !== null && row.longitude !== null
          ? true
          : Boolean(row.locationNote),
      })),
      pagination: { page, pageSize: SIGHTING_PAGE_SIZE, total, totalPages },
    },
    { headers: noStore }
  );
}
