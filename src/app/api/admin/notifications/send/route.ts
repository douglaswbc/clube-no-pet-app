import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/admin-auth";
import { recordAdminAction } from "@/lib/admin-audit";
import { prisma } from "@/lib/prisma";
import { dispatchNotification } from "@/lib/notifications";
import { notificationCategories, notificationChannels } from "@/lib/notification-preferences";

export const dynamic = "force-dynamic";

const sendSchema = z.object({
  segment: z.enum(["marketing_opt_in", "selected_users"]),
  category: z.enum(notificationCategories),
  kind: z.enum(["transactional", "promotional"]),
  subject: z.string().trim().min(3, "Informe o assunto.").max(160),
  body: z.string().trim().min(10, "Informe a mensagem.").max(4000),
  channels: z.array(z.enum(notificationChannels)).min(1).max(3),
  userIds: z.array(z.string().trim().min(1).max(64)).max(50).optional(),
  confirm: z.literal("ENVIAR", { error: "Digite ENVIAR para confirmar a comunicação em massa." }),
});

/**
 * Comunicação em massa segmentada.
 *
 * - Nunca envia para todos os usuários indistintamente.
 * - `marketing_opt_in` usa apenas quem habilitou marketing explicitamente.
 * - `selected_users` exige a lista de contas e é limitado a 50 por lote.
 * - WhatsApp não é usado em massa; campanhas promocionais exigem template
 *   aprovado e são tratadas em fluxo próprio.
 * - O envio individual continua respeitando as preferências e o histórico.
 */
export async function POST(request: NextRequest) {
  const admin = await getAdminSession("communication.write");
  if (!admin) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });

  const parsed = sendSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dados inválidos." }, { status: 400 });
  }
  const input = parsed.data;
  const channels = input.channels.filter((channel) => channel !== "whatsapp");
  if (channels.length === 0) {
    return NextResponse.json({ error: "Escolha ao menos um canal de envio em massa." }, { status: 400 });
  }
  if (input.segment === "marketing_opt_in" && (input.category !== "marketing" || input.kind !== "promotional")) {
    return NextResponse.json(
      { error: "O segmento de opt-in só pode receber comunicações promocionais de marketing." },
      { status: 400 }
    );
  }

  let userIds: string[] = [];
  if (input.segment === "selected_users") {
    userIds = [...new Set(input.userIds ?? [])];
    if (userIds.length === 0) {
      return NextResponse.json({ error: "Informe ao menos uma conta para o envio selecionado." }, { status: 400 });
    }
    const found = await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true } });
    userIds = found.map((user) => user.id);
  } else {
    const rows = await prisma.notificationPreference.findMany({
      where: {
        category: "marketing",
        enabled: true,
        channel: { in: channels },
      },
      select: { userId: true },
      distinct: ["userId"],
      take: 500,
    });
    userIds = rows.map((row) => row.userId);
  }

  if (userIds.length === 0) {
    return NextResponse.json(
      { error: "Nenhuma conta atende ao segmento com opt-in para os canais escolhidos." },
      { status: 409 }
    );
  }

  const batchId = randomUUID();
  const totals = {
    recipients: userIds.length,
    delivered: 0,
    skipped: 0,
    failed: 0,
    byChannel: {} as Record<string, { delivered: number; skipped: number; failed: number }>,
  };

  for (const userId of userIds) {
    const result = await dispatchNotification({
      userId,
      category: input.category,
      kind: input.kind,
      title: input.subject,
      body: input.body,
      emailSubject: input.subject,
      emailText: input.body,
      channels,
      dedupeKey: `admin-bulk:${batchId}:${userId}`,
      source: "admin_bulk",
      metadata: { batchId, adminEmail: admin.email },
    });
    totals.delivered += result.delivered.length;
    totals.skipped += result.skipped.length;
    totals.failed += result.failed.length;
    for (const channel of channels) {
      const entry = (totals.byChannel[channel] ??= { delivered: 0, skipped: 0, failed: 0 });
      if (result.delivered.some((item) => item.channel === channel)) entry.delivered += 1;
      else if (result.failed.some((item) => item.channel === channel)) entry.failed += 1;
      else entry.skipped += 1;
    }
  }

  await recordAdminAction({
    adminEmail: admin.email,
    action: "notification_bulk_send",
    targetType: "notification_batch",
    targetId: batchId,
    summary: `Comunicação em massa (${input.category}/${input.kind}) para ${totals.recipients} contas: ${totals.delivered} entregas, ${totals.skipped} bloqueios, ${totals.failed} falhas.`,
  });

  return NextResponse.json({ batchId, ...totals }, { headers: { "Cache-Control": "no-store" } });
}
