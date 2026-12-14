import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getPublicVapidKey } from "@/lib/push";
import { featureRequired, getUserEntitlements, hasFeature } from "@/lib/entitlements";

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const endpoint = request.headers.get("x-push-endpoint");
  const [count, total, publicKey] = await Promise.all([
    prisma.pushSubscription.count({
      where: { userId: user.id, ...(endpoint ? { endpoint } : {}) },
    }),
    prisma.pushSubscription.count({ where: { userId: user.id } }),
    getPublicVapidKey(),
  ]);

  return NextResponse.json({
    subscribed: count > 0,
    count,
    total,
    publicKey,
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const entitlements = await getUserEntitlements(user);
  if (!hasFeature(entitlements, "notification.push")) {
    return NextResponse.json(featureRequired("notification.push", entitlements), { status: 403 });
  }

  try {
    const body = await request.json();
    const endpoint = typeof body.endpoint === "string" ? body.endpoint : "";
    const p256dh =
      body.keys && typeof body.keys.p256dh === "string" ? body.keys.p256dh : "";
    const auth =
      body.keys && typeof body.keys.auth === "string" ? body.keys.auth : "";

    if (!endpoint || !p256dh || !auth) {
      return NextResponse.json(
        { error: "Dados da inscrição Push inválidos." },
        { status: 400 }
      );
    }

    // O endpoint é único por navegador. Se ele já pertence a outra conta
    // (dispositivo compartilhado ou endpoint reaproveitado), não transferimos a
    // inscrição: o titular original manteria as notificações sem saber.
    const existing = await prisma.pushSubscription.findUnique({
      where: { endpoint },
      select: { id: true, userId: true },
    });
    if (existing && existing.userId !== user.id) {
      return NextResponse.json(
        { error: "Este dispositivo já está inscrito em outra conta." },
        { status: 409 }
      );
    }

    const subscription = existing
      ? await prisma.pushSubscription.update({
          where: { id: existing.id },
          data: { p256dh, auth },
        })
      : await prisma.pushSubscription.create({
          data: { userId: user.id, endpoint, p256dh, auth },
        });

    return NextResponse.json({ ok: true, id: subscription.id }, { status: 201 });
  } catch (error) {
    console.error("Push subscribe error:", error);
    return NextResponse.json(
      { error: "Não foi possível salvar a inscrição de notificações." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const endpoint = typeof body.endpoint === "string" ? body.endpoint : "";

    if (endpoint) {
      await prisma.pushSubscription.deleteMany({
        where: { userId: user.id, endpoint },
      });
    } else {
      await prisma.pushSubscription.deleteMany({
        where: { userId: user.id },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Push unsubscribe error:", error);
    return NextResponse.json(
      { error: "Erro ao remover inscrição Push." },
      { status: 500 }
    );
  }
}
