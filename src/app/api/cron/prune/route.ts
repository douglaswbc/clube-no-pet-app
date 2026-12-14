import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { pruneExpiredData } from "@/lib/prune-data";

/**
 * Expurgo periódico de dados operacionais: sessões, códigos, logs, avistamentos,
 * eventos e contadores de tentativas. Autenticado por CRON_SECRET e idempotente.
 */
async function handle(request: NextRequest) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  try {
    const result = await pruneExpiredData();
    return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Falha ao executar a limpeza de dados." },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function GET(request: NextRequest) {
  return handle(request);
}

export async function POST(request: NextRequest) {
  return handle(request);
}
