import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { recordAdminAction } from "@/lib/admin-audit";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import {
  emptyLegalSettings,
  legalFieldLabels,
  legalSettingsFromRow,
  missingLegalFields,
  type LegalSettings,
} from "@/lib/legal";

const optionalEmail = z.string("Informe o e-mail como texto.").trim().toLowerCase().max(254, "Use até 254 caracteres.")
  .refine((value) => !value || z.string().email().safeParse(value).success, "Informe um e-mail válido.");

const legalSchema = z.object({
  companyName: z.string("Informe a razão social como texto.").trim().max(160, "Use até 160 caracteres."),
  cnpj: z.string("Informe o CNPJ como texto.").trim().max(20, "Use até 20 caracteres.")
    .refine((value) => !value || value.replace(/\D/g, "").length === 14, "Informe os 14 dígitos do CNPJ."),
  address: z.string("Informe o endereço como texto.").trim().max(240, "Use até 240 caracteres."),
  supportEmail: optionalEmail,
  dpoEmail: optionalEmail,
  jurisdiction: z.string("Informe a cidade/UF como texto.").trim().max(120, "Use até 120 caracteres."),
});

async function currentSettings(): Promise<LegalSettings> {
  const row = await prisma.legalSettings.findUnique({ where: { id: "default" } });
  return row ? legalSettingsFromRow(row) : emptyLegalSettings;
}

export async function GET() {
  const admin = await getAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }

  const settings = await currentSettings();
  return NextResponse.json(
    { settings, missingFields: missingLegalFields(settings) },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function PUT(request: NextRequest) {
  const admin = await getAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }

  const parsed = legalSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const data = parsed.data;
  const row = await prisma.legalSettings.upsert({
    where: { id: "default" },
    create: { id: "default", ...data, updatedBy: admin.email },
    update: { ...data, updatedBy: admin.email },
  });
  const settings = legalSettingsFromRow(row);

  const missing = missingLegalFields(settings);
  await recordAdminAction({
    adminEmail: admin.email,
    action: "legal_updated",
    targetType: "system",
    summary: missing.length
      ? `Atualizou os documentos legais. Ainda faltam: ${missing.map((field) => legalFieldLabels[field]).join(", ")}.`
      : "Atualizou os documentos legais. Todos os dados cadastrais estão publicados.",
  });

  return NextResponse.json({ settings, missingFields: missing });
}
