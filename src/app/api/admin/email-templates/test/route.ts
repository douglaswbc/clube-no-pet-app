import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/admin-auth";
import { recordAdminAction } from "@/lib/admin-audit";
import { prisma } from "@/lib/prisma";
import { emailConfigured, sendTransactionalEmail } from "@/lib/email-delivery";
import { emailTemplateDefinition, renderEmailTemplate } from "@/lib/email-templates";
import { getLegalSettings } from "@/lib/legal";
import { resolveSiteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

const testSchema = z.object({
  key: z.string().trim().min(1).max(60),
  to: z.string().trim().email("Informe um e-mail válido.").optional(),
});

export async function POST(request: NextRequest) {
  const admin = await getAdminSession("communication.write");
  if (!admin) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });

  const parsed = testSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dados inválidos." }, { status: 400 });
  }

  const definition = emailTemplateDefinition(parsed.data.key);
  if (!definition) return NextResponse.json({ error: "Modelo não encontrado." }, { status: 404 });
  if (!(await emailConfigured())) {
    return NextResponse.json(
      { error: "Configure o Resend em Admin → Integrações para enviar o teste." },
      { status: 503 }
    );
  }

  const row = await prisma.emailTemplate.findUnique({ where: { key: definition.key } });
  const customization = row?.active ? row : null;
  const settings = await getLegalSettings();
  const to = parsed.data.to || admin.email;
  const baseUrl = resolveSiteUrl(settings);
  const variables: Record<string, string> = {
    nome: "Tutor de teste",
    email: to,
    link: `${baseUrl.replace(/\/$/, "")}/app`,
    data: new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "America/Sao_Paulo" }).format(new Date()),
    detalhe: "Mensagem de teste do painel administrativo. Nenhum dado real de tutor foi usado.",
    pet: "Nina",
    plano: "Proteção Plus",
    codigo: "123456",
    validade: "15 minutos",
  };
  const subject = renderEmailTemplate(customization?.subject || definition.subject, variables);
  const text = renderEmailTemplate(customization?.body || definition.body, variables);

  const result = await sendTransactionalEmail({
    to,
    subject: `[Teste] ${subject}`.slice(0, 200),
    text,
    idempotencyKey: `email-template-test/${definition.key}/${Date.now()}`,
  });

  await recordAdminAction({
    adminEmail: admin.email,
    action: "email_template_test",
    targetType: "email_template",
    targetId: definition.key,
    summary: result.sent
      ? `Enviou um teste do modelo ${definition.name} para ${to}.`
      : `Falhou ao enviar o teste do modelo ${definition.name}.`,
  });

  if (!result.sent) {
    return NextResponse.json(
      { error: result.error || "Não foi possível enviar o e-mail de teste." },
      { status: result.status && result.status >= 400 ? 502 : 503 }
    );
  }

  return NextResponse.json({ ok: true, to }, { headers: { "Cache-Control": "no-store" } });
}
