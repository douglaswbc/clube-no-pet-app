import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const reminderStaleAfterMs = 3 * 60 * 60 * 1000;

/**
 * Verificação de saúde para monitoramento externo. Não expõe dados pessoais
 * nem segredos: apenas banco, versão e idade da última execução de lembretes.
 */
export async function GET() {
  const startedAt = Date.now();
  try {
    const [users, lastRun] = await Promise.all([
      prisma.user.count(),
      prisma.reminderRun.findFirst({
        orderBy: { startedAt: "desc" },
        select: { startedAt: true, ok: true, error: true },
      }),
    ]);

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
      accounts: users,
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
