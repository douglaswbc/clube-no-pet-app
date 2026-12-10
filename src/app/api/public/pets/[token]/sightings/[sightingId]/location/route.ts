import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import {
  isLikelyBotUserAgent,
  locationSubmissionSchema,
  petRecoveryTokenPattern,
} from "@/lib/pet-sighting";
import { sendSightingNotification } from "@/lib/sighting-notifications";

const noStore = { "Cache-Control": "no-store" } as const;

function clientAddress(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first || request.headers.get("x-real-ip") || "desconhecido";
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ token: string; sightingId: string }> }
) {
  const { token, sightingId } = await context.params;
  if (!petRecoveryTokenPattern.test(token)) {
    return NextResponse.json({ error: "Identificação não encontrada." }, { status: 404, headers: noStore });
  }
  if (isLikelyBotUserAgent(request.headers.get("user-agent"))) {
    return new NextResponse(null, { status: 204, headers: noStore });
  }

  const limit = rateLimit(`sighting-location:${clientAddress(request)}:${token}`, 12, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Muitos envios em sequência. Tente novamente em instantes." },
      { status: 429, headers: { ...noStore, "Retry-After": String(limit.retryAfter) } }
    );
  }

  const parsed = locationSubmissionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400, headers: noStore });
  }

  const sighting = await prisma.petSighting.findFirst({
    where: { id: sightingId, pet: { recoveryToken: token } },
    select: {
      id: true,
      petId: true,
      shareToken: true,
      status: true,
      latitude: true,
      longitude: true,
    },
  });

  // O identificador do evento é opaco e o token de compartilhamento impede que
  // um visitante altere o registro criado por outro.
  if (!sighting || sighting.shareToken !== parsed.data.shareToken) {
    return NextResponse.json({ error: "Registro de acesso não encontrado." }, { status: 404, headers: noStore });
  }

  const hasCoordinates =
    typeof parsed.data.latitude === "number" && typeof parsed.data.longitude === "number";

  if (sighting.status !== "viewed") {
    const sameCoordinates =
      hasCoordinates &&
      sighting.latitude === parsed.data.latitude &&
      sighting.longitude === parsed.data.longitude;
    if (sameCoordinates) {
      return NextResponse.json(
        { ok: true, status: sighting.status, alreadyShared: true },
        { headers: noStore }
      );
    }
    return NextResponse.json(
      { error: "Este acesso já possui uma localização registrada." },
      { status: 409, headers: noStore }
    );
  }

  const sharedAt = new Date();
  const update = await prisma.petSighting.updateMany({
    where: { id: sighting.id, status: "viewed" },
    data: hasCoordinates
      ? {
          status: "location_shared",
          latitude: parsed.data.latitude,
          longitude: parsed.data.longitude,
          accuracy: parsed.data.accuracy ?? null,
          locationNote: "",
          locationSharedAt: sharedAt,
        }
      : {
          status: "manual_location",
          latitude: null,
          longitude: null,
          accuracy: null,
          locationNote: parsed.data.locationNote ?? "",
          locationSharedAt: sharedAt,
        },
  });

  // Dois envios simultâneos: o segundo é tratado como idempotente.
  if (update.count === 0) {
    const current = await prisma.petSighting.findUnique({
      where: { id: sighting.id },
      select: { status: true },
    });
    if (current && current.status !== "viewed") {
      return NextResponse.json(
        { ok: true, status: current.status, alreadyShared: true },
        { headers: noStore }
      );
    }
    return NextResponse.json(
      { error: "Não foi possível registrar a localização. Tente novamente." },
      { status: 409, headers: noStore }
    );
  }

  // Uma falha de notificação nunca desfaz o armazenamento da localização.
  try {
    const notification = await sendSightingNotification({
      petId: sighting.petId,
      sightingId: sighting.id,
      kind: "location",
    });
    if (notification.sent) {
      await prisma.petSighting.update({
        where: { id: sighting.id },
        data: { notificationSentAt: new Date() },
      });
    }
  } catch (error) {
    console.error("Falha ao notificar localização compartilhada.", error);
  }

  return NextResponse.json(
    {
      ok: true,
      status: hasCoordinates ? "location_shared" : "manual_location",
      locationSharedAt: sharedAt.toISOString(),
    },
    { headers: noStore }
  );
}
