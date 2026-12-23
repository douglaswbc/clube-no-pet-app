import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { resendConfig } from "@/lib/account-email-code";
import { getPublicVapidKey } from "@/lib/push";
import { whatsappConfigured } from "@/lib/whatsapp";
import { mercadopagoConfigured } from "@/lib/mercadopago";
import { prisma } from "@/lib/prisma";

export async function GET() {
  if (!(await getAdminSession("integrations.read"))) return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  const [events, publicKey, emailTest, run, whatsappReady, mercadopagoReady] = await Promise.all([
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
    whatsappConfigured(),
    mercadopagoConfigured(),
  ]);
  return NextResponse.json(
    {
      integrations: [
        {
          name: "Mercado Pago",
          configured: mercadopagoReady,
          lastActivity: events[0]?.receivedAt ?? null,
          detail:
            "Assinaturas recorrentes via preapproval. As credenciais ficam cifradas no painel e as ofertas são mapeadas em Planos e permissões.",
          href: "/admin/integracoes",
        },
        {
          name: "WhatsApp Business",
          configured: whatsappReady,
          lastActivity: null,
          detail:
            "Somente API oficial da Meta, com envio habilitado, token, número e templates aprovados. Credenciais gerenciadas no painel; sem configuração, nenhuma mensagem é enviada.",
          href: "/admin/integracoes",
        },
        {
          name: "Resend",
          configured: Boolean(await resendConfig()),
          lastActivity: emailTest?.createdAt ?? null,
          detail:
            "Envio de e-mails transacionais. A última atividade indica um teste solicitado pelo painel. A entrega final e falhas de destinatários devem ser conferidas no Resend.",
          href: "/admin/emails",
        },
        {
          name: "Web Push / VAPID",
          configured: Boolean(publicKey && process.env.VAPID_PRIVATE_KEY?.trim()),
          lastActivity: run?.startedAt ?? null,
          detail:
            "Chave pública e assunto são editáveis nesta tela. A chave privada permanece no ambiente. Confira falhas no monitoramento.",
          href: "/admin/integracoes",
        },
      ],
      events,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
