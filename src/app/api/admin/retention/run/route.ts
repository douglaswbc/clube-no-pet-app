import { NextResponse } from "next/server";
import { recordAdminAction } from "@/lib/admin-audit";
import { getAdminSession } from "@/lib/admin-auth";
import { runRetentionNudges } from "@/lib/retention";

export async function POST() {
  const admin = await getAdminSession("communication.write");
  if (!admin) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }

  const result = await runRetentionNudges();
  await recordAdminAction({
    adminEmail: admin.email,
    action: "retention_run",
    targetType: "retention",
    summary: result.ok
      ? `Executou a retenção: ${result.checkedUsers} contas verificadas, ${result.planned} lembretes planejados, ${result.delivered} entregas.`
      : `Rotina de retenção falhou: ${result.error ?? "erro desconhecido"}.`,
  });

  return NextResponse.json(result, {
    status: result.ok ? 200 : 502,
    headers: { "Cache-Control": "no-store" },
  });
}
