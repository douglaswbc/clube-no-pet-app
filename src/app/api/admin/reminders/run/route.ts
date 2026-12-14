import { NextResponse } from "next/server";
import { recordAdminAction } from "@/lib/admin-audit";
import { getAdminSession } from "@/lib/admin-auth";
import { runReminders } from "@/lib/run-reminders";

export async function POST() {
  const admin = await getAdminSession("communication.write");
  if (!admin) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }

  const result = await runReminders("admin");
  await recordAdminAction({
    adminEmail: admin.email,
    action: "reminders_run",
    targetType: "reminder_run",
    targetId: result.runId,
    summary: result.ok
      ? `Executou a verificação de lembretes: ${result.checked} verificados, ${result.sentNotifications} envios.`
      : `Verificação de lembretes falhou: ${result.error ?? "erro desconhecido"}.`,
  });

  return NextResponse.json(result, {
    status: result.ok ? 200 : result.error?.includes("VAPID") ? 500 : 502,
    headers: { "Cache-Control": "no-store" },
  });
}
