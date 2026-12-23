import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { recordAdminAction } from "@/lib/admin-audit";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

const DEFAULT_SUBJECT = "mailto:contato@atelienopet.com.br";

const pushSchema = z.object({
  vapidPublicKey: z.string("Informe a chave pública como texto.").trim().max(200, "Use até 200 caracteres."),
  vapidSubject: z.string("Informe o assunto VAPID como texto.").trim().max(300, "Use até 300 caracteres."),
});

/**
 * Estado da configuração de Web Push. A chave privada nunca sai do ambiente;
 * aqui só indicamos se ela existe. A chave pública e o assunto podem vir do
 * painel (LegalSettings) ou das variáveis de ambiente como fallback.
 */
async function pushSettings() {
  const row = await prisma.legalSettings.findUnique({
    where: { id: "default" },
    select: { vapidPublicKey: true, vapidSubject: true, updatedAt: true, updatedBy: true },
  });
  const panelPublicKey = row?.vapidPublicKey.trim() ?? "";
  const panelSubject = row?.vapidSubject.trim() ?? "";
  const envPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ?? "";
  const envSubject = process.env.VAPID_SUBJECT?.trim() ?? "";
  return {
    vapidPublicKey: panelPublicKey,
    vapidSubject: panelSubject,
    publicKeySource: panelPublicKey ? "panel" : envPublicKey ? "env" : "missing",
    subjectSource: panelSubject ? "panel" : envSubject ? "env" : "default",
    effectiveSubject: panelSubject || envSubject || DEFAULT_SUBJECT,
    privateKeyConfigured: Boolean(process.env.VAPID_PRIVATE_KEY?.trim()),
    updatedAt: row?.updatedAt.toISOString() ?? null,
    updatedBy: row?.updatedBy ?? "",
  };
}

export async function GET() {
  if (!(await getAdminSession("integrations.read"))) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }
  return NextResponse.json(await pushSettings(), { headers: { "Cache-Control": "private, no-store" } });
}

export async function PUT(request: NextRequest) {
  const admin = await getAdminSession("integrations.write");
  if (!admin) {
    return NextResponse.json({ error: "Entre como administrador com permissão de escrita." }, { status: 401 });
  }
  const parsed = pushSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const before = await prisma.legalSettings.findUnique({
    where: { id: "default" },
    select: { vapidPublicKey: true, vapidSubject: true },
  });
  await prisma.legalSettings.upsert({
    where: { id: "default" },
    create: { id: "default", ...parsed.data, updatedBy: admin.email },
    update: { ...parsed.data, updatedBy: admin.email },
  });

  const changes: string[] = [];
  if ((before?.vapidPublicKey ?? "") !== parsed.data.vapidPublicKey) changes.push("chave pública VAPID");
  if ((before?.vapidSubject ?? "") !== parsed.data.vapidSubject) changes.push("assunto VAPID");
  await recordAdminAction({
    adminEmail: admin.email,
    action: "push_settings_updated",
    targetType: "system",
    summary: changes.length
      ? `Atualizou Web Push: ${changes.join(", ")}.`
      : "Salvou Web Push sem alterações.",
  });

  return NextResponse.json(await pushSettings());
}
