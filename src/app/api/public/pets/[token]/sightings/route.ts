import { createHash, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import {
  isLikelyBotUserAgent,
  petRecoveryTokenPattern,
  SIGHTING_DEDUPE_WINDOW_MS,
  viewEventSchema,
} from "@/lib/pet-sighting";
import { sendSightingNotification } from "@/lib/sighting-notifications";

const noStore = { "Cache-Control": "no-store" } as const;

function clientAddress(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first || request.headers.get("x-real-ip") || "desconhecido";
}

function isPrefetchRequest(request: NextRequest) {
  const purpose = `${request.headers.get("purpose") ?? ""} ${request.headers.get("sec-purpose") ?? ""}`.toLowerCase();
  return Boolean(request.headers.get("next-router-prefetch")) || purpose.includes("prefetch");
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!petRecoveryTokenPattern.test(token)) {
    return NextResponse.json({ error: "Identificação não encontrada." }, { status: 404, headers: noStore });
  }

  // Crawlers, pré-visualizações de links e prefetch não são acessos de pessoas.
  if (isPrefetchRequest(request) || isLikelyBotUserAgent(request.headers.get("user-agent"))) {
    return new NextResponse(null, { status: 204, headers: noStore });
  }

  const limit = rateLimit(`sighting-view:${clientAddress(request)}`, 30, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Muitos acessos em sequência. Tente novamente em instantes." },
      { status: 429, headers: { ...noStore, "Retry-After": String(limit.retryAfter) } }
    );
  }

  const parsed = viewEventSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400, headers: noStore });
  }

  const pet = await prisma.pet.findUnique({
    where: { recoveryToken: token },
    select: { id: true },
  });
  if (!pet) {
    return NextResponse.json({ error: "Identificação não encontrada." }, { status: 404, headers: noStore });
  }

  try {
    const dedupeKey = createHash("sha256").update(`${pet.id}:${parsed.data.eventKey}`).digest("hex");
    const recent = await prisma.petSighting.findFirst({
      where: {
        petId: pet.id,
        dedupeKey,
        createdAt: { gte: new Date(Date.now() - SIGHTING_DEDUPE_WINDOW_MS) },
      },
      orderBy: { createdAt: "desc" },
      select: { id: true, shareToken: true, status: true, createdAt: true },
    });

    if (recent) {
      return NextResponse.json({ sighting: recent, created: false }, { headers: noStore });
    }

    const sighting = await prisma.petSighting.create({
      data: {
        petId: pet.id,
        shareToken: randomUUID(),
        dedupeKey,
        source: parsed.data.source ?? "link",
        status: "viewed",
      },
      select: { id: true, shareToken: true, status: true, createdAt: true },
    });

    // A notificação de acesso é opcional e nunca deve impedir o registro.
    void sendSightingNotification({ petId: pet.id, sightingId: sighting.id, kind: "view" })
      .then(async (result) => {
        if (!result.sent) return;
        await prisma.petSighting.update({
          where: { id: sighting.id },
          data: { notificationSentAt: new Date() },
        }).catch(() => undefined);
      })
      .catch((error) => console.error("Falha ao notificar acesso à identificação.", error));

    return NextResponse.json({ sighting, created: true }, { status: 201, headers: noStore });
  } catch (error) {
    console.error("Sighting view error:", error);
    return NextResponse.json(
      { error: "Não foi possível registrar o acesso agora." },
      { status: 500, headers: noStore }
    );
  }
}
