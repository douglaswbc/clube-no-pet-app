import { NextRequest, NextResponse } from "next/server";
import { deliverAccountCode } from "@/lib/account-email-code";
import { secretsMatch } from "@/lib/admin-auth";
import { syncBillingSubscription } from "@/lib/billing-sync";
import { hotmartBillingSnapshot, hotmartConfig, hotmartNotice, hotmartProvider } from "@/lib/hotmart";

const maxBytes = 64 * 1024;

export async function POST(request: NextRequest) {
  const config = hotmartConfig();
  if (!config) return NextResponse.json({ error: "Webhook ainda não configurado." }, { status: 503 });

  const hottok = request.headers.get("x-hotmart-hottok");
  if (!hottok || !secretsMatch(hottok, config.hottok)) {
    return NextResponse.json({ error: "Hottok inválido." }, { status: 401 });
  }

  if (Number(request.headers.get("content-length")) > maxBytes) {
    return NextResponse.json({ error: "Notificação muito grande." }, { status: 413 });
  }

  let notice;
  let snapshot;
  try {
    const contents = await request.text();
    if (Buffer.byteLength(contents) > maxBytes) {
      return NextResponse.json({ error: "Notificação muito grande." }, { status: 413 });
    }
    notice = hotmartNotice.parse(JSON.parse(contents));
    snapshot = hotmartBillingSnapshot(notice, config.productId);
  } catch {
    return NextResponse.json({ error: "Confira a versão 2.0.0 e os dados da notificação." }, { status: 400 });
  }

  if (!snapshot) return NextResponse.json({ status: "ignored" });
  let updated;
  try {
    updated = await syncBillingSubscription(hotmartProvider, `${hotmartProvider}:${notice.id}`, notice.event, snapshot);
  } catch (error) {
    const detail = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    console.error("Falha ao registrar notificação da Hotmart.", detail);
    return NextResponse.json({ error: "Não foi possível registrar a notificação." }, { status: 500 });
  }
  if (snapshot.email && snapshot.payment?.status === "approved") {
    try {
      await deliverAccountCode(snapshot.email, "activation", "purchase");
    } catch {
      console.error("Falha ao enviar código após a compra.");
      return NextResponse.json({ error: "Cobrança registrada. O envio do código precisa ser tentado novamente." }, { status: 503 });
    }
  }
  return NextResponse.json({ status: updated ? "processed" : "duplicate" });
}
