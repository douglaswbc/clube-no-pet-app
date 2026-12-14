import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { hotmartConfig } from "@/lib/hotmart";
import { resendConfig } from "@/lib/account-email-code";
import { getPublicVapidKey } from "@/lib/push";
import { whatsappConfigured } from "@/lib/whatsapp";
import { prisma } from "@/lib/prisma";

export async function GET() {
  if (!(await getAdminSession("integrations.read"))) return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  const [events, publicKey, emailTest, run] = await Promise.all([
    prisma.billingEvent.findMany({
      orderBy: [{ receivedAt: "desc" }, { id: "desc" }],
      take: 10,
      select: { type: true, receivedAt: true },
    }),
    getPublicVapidKey(),
    prisma.adminAuditLog.findFirst({
      where: { action: "email_tested" },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
    prisma.reminderRun.findFirst({
      orderBy: { startedAt: "desc" },
      select: { startedAt: true, ok: true, failedSubscriptions: true },
    }),
  ]);
  return NextResponse.json(
    {
      integrations: [
        {
          name: "Hotmart",
          configured: Boolean(hotmartConfig()),
          lastActivity: events[0]?.receivedAt ?? null,
          detail:
            "Eventos recebidos e autenticados. Configure produto e Hottok no ambiente e mapeie as ofertas em Planos e permissões.",
          href: "/admin/planos",
        },
        {
          name: "Resend",
          configured: Boolean(resendConfig()),
          lastActivity: emailTest?.createdAt ?? null,
          detail:
            "A última atividade indica um teste solicitado pelo painel. A entrega final e falhas de destinatários devem ser conferidas no Resend.",
          href: "/admin/emails",
        },
        {
          name: "Web Push / VAPID",
          configured: Boolean(publicKey && process.env.VAPID_PRIVATE_KEY?.trim()),
          lastActivity: run?.startedAt ?? null,
          detail:
            "Chave pública e assunto são editáveis nas configurações do sistema. A chave privada permanece no ambiente. Confira falhas no monitoramento.",
          href: "/admin/documentos",
        },
        {
          name: "WhatsApp Business",
          configured: whatsappConfigured(),
          lastActivity: null,
          detail:
            "Somente API oficial da Meta, com envio habilitado, token, número e templates aprovados. Sem configuração, nenhuma mensagem é enviada e o canal fica apenas como preferência do tutor.",
          href: "/admin/notificacoes",
        },
      ],
      events,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
