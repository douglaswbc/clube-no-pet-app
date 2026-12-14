import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { ensureVapidConfigured, webpush } from "@/lib/push";
import { featureRequired, getUserEntitlements, hasFeature } from "@/lib/entitlements";

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const entitlements = await getUserEntitlements(user);
  if (!hasFeature(entitlements, "notification.push")) {
    return NextResponse.json(featureRequired("notification.push", entitlements), { status: 403 });
  }

  if (!(await ensureVapidConfigured())) {
    return NextResponse.json(
      {
        error:
          "Chaves VAPID não configuradas no servidor. Informe a chave pública no painel administrativo e a chave privada em VAPID_PRIVATE_KEY.",
      },
      { status: 500 }
    );
  }

  const body = await request.json().catch(() => null);
  const endpoint = typeof body?.endpoint === "string" ? body.endpoint : "";
  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId: user.id, ...(endpoint ? { endpoint } : {}) },
  });

  if (subscriptions.length === 0) {
    return NextResponse.json(
      {
        error:
          "Nenhum dispositivo inscrito encontrado. Clique em 'Ativar Lembretes' primeiro.",
      },
      { status: 400 }
    );
  }

  const payload = JSON.stringify({
    title: "🐾 Clube Nó Pet",
    body: `Olá, ${user.nome}! Suas notificações de saúde do pet estão funcionando perfeitamente.`,
    url: "/app?tab=saude",
    tag: "clube-no-pet-test",
  });

  let sent = 0;
  let removed = 0;
  let failed = 0;

  for (const sub of subscriptions) {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.p256dh,
            auth: sub.auth,
          },
        },
        payload
      );
      sent += 1;
    } catch (err: unknown) {
      const statusCode =
        typeof err === "object" && err !== null && "statusCode" in err
          ? (err as { statusCode?: number }).statusCode
          : undefined;
      if (statusCode === 404 || statusCode === 410) {
        await prisma.pushSubscription.delete({ where: { id: sub.id } });
        removed += 1;
      } else {
        failed += 1;
        console.error("Push test send error:", err);
      }
    }
  }

  if (sent === 0) {
    return NextResponse.json(
      {
        error:
          "Não foi possível entregar a notificação neste dispositivo. Tente reativar os lembretes.",
        sent,
        removed,
        failed,
      },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true, sent, removed, failed });
}
