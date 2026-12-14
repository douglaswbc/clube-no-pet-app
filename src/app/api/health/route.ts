import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const reminderStaleAfterMs = 3 * 60 * 60 * 1000;

/**
 * Verificação de saúde para monitoramento externo. Não expõe dados pessoais,
 * métricas de negócio nem segredos: apenas estado do banco e horário da última
 * execução de lembretes.
 */
export async function GET() {
  const startedAt = Date.now();
  try {
    const lastRun = await prisma.reminderRun.findFirst({
      orderBy: { startedAt: "desc" },
      select: { startedAt: true, ok: true },
    });

    const reminders = {
      lastRunAt: lastRun?.startedAt ?? null,
      lastRunOk: lastRun?.ok ?? null,
      stale: lastRun ? Date.now() - lastRun.startedAt.getTime() > reminderStaleAfterMs : true,
    };

    return NextResponse.json({
      ok: true,
      time: new Date().toISOString(),
      latencyMs: Date.now() - startedAt,
      database: "ok",
      reminders,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({
      ok: false,
      time: new Date().toISOString(),
      database: "error",
    }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
