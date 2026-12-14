import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/admin-auth";
import { recordAdminAction } from "@/lib/admin-audit";
import { prisma } from "@/lib/prisma";
import {
  emailTemplateDefinition,
  emailTemplateDefinitions,
  unknownTemplateVariables,
} from "@/lib/email-templates";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  key: z.string().trim().min(1).max(60),
  subject: z.string().trim().max(200).optional(),
  body: z.string().max(20000).optional(),
  active: z.boolean().optional(),
  reset: z.boolean().optional(),
});

export async function GET() {
  if (!(await getAdminSession("communication.read"))) {
    return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  }

  const rows = await prisma.emailTemplate.findMany();
  const custom = new Map(rows.map((row) => [row.key, row]));
  const items = emailTemplateDefinitions().map((definition) => {
    const row = custom.get(definition.key);
    return {
      key: definition.key,
      name: definition.name,
      category: definition.category,
      kind: definition.kind,
      variables: definition.variables,
      defaultSubject: definition.subject,
      defaultBody: definition.body,
      subject: row?.subject ?? definition.subject,
      body: row?.body ?? definition.body,
      active: row?.active ?? true,
      customized: Boolean(row),
      updatedAt: row?.updatedAt ?? null,
      updatedBy: row?.updatedBy ?? "",
    };
  });

  return NextResponse.json({ items }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PUT(request: NextRequest) {
  const admin = await getAdminSession("communication.write");
  if (!admin) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });

  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dados inválidos." }, { status: 400 });
  }

  const definition = emailTemplateDefinition(parsed.data.key);
  if (!definition) return NextResponse.json({ error: "Modelo não encontrado." }, { status: 404 });

  if (parsed.data.reset) {
    await prisma.emailTemplate.deleteMany({ where: { key: definition.key } });
    await recordAdminAction({
      adminEmail: admin.email,
      action: "email_template_reset",
      targetType: "email_template",
      targetId: definition.key,
      summary: `Restaurou o modelo ${definition.name} para o padrão do código.`,
    });
    return NextResponse.json({ ok: true, reset: true }, { headers: { "Cache-Control": "no-store" } });
  }

  const subject = (parsed.data.subject ?? definition.subject).trim();
  const body = parsed.data.body ?? definition.body;
  if (!subject) return NextResponse.json({ error: "Informe o assunto do modelo." }, { status: 400 });
  if (body.trim().length < 10) return NextResponse.json({ error: "O corpo do modelo está muito curto." }, { status: 400 });

  const unknown = [
    ...unknownTemplateVariables(subject, definition.variables),
    ...unknownTemplateVariables(body, definition.variables),
  ];
  if (unknown.length > 0) {
    return NextResponse.json(
      {
        error: `Variáveis não permitidas: ${[...new Set(unknown)].join(", ")}. Disponíveis: ${definition.variables.join(", ")}.`,
      },
      { status: 400 }
    );
  }

  const row = await prisma.emailTemplate.upsert({
    where: { key: definition.key },
    update: {
      subject: subject.slice(0, 200),
      body: body.slice(0, 20000),
      active: parsed.data.active ?? true,
      updatedBy: admin.email,
    },
    create: {
      key: definition.key,
      name: definition.name,
      subject: subject.slice(0, 200),
      body: body.slice(0, 20000),
      category: definition.kind,
      active: parsed.data.active ?? true,
      updatedBy: admin.email,
    },
    select: { key: true, subject: true, body: true, active: true, updatedAt: true },
  });

  await recordAdminAction({
    adminEmail: admin.email,
    action: "email_template_update",
    targetType: "email_template",
    targetId: definition.key,
    summary: `Atualizou o modelo ${definition.name} (${parsed.data.active === false ? "inativo" : "ativo"}).`,
  });

  return NextResponse.json({ item: row }, { headers: { "Cache-Control": "no-store" } });
}
