import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { recordAdminAction } from "@/lib/admin-audit";
import { getAdminSession } from "@/lib/admin-auth";
import { formatBRL } from "@/lib/money";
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

const optionalHttps = z.string("Informe a URL como texto.").trim().max(500, "Use até 500 caracteres.")
  .refine((value) => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password;
    } catch {
      return false;
    }
  }, "Informe uma URL https válida (a Hotmart usa links https).");

const cents = z.number("Informe o preço como número.").int().min(0, "O preço não pode ser negativo.")
  .max(100_000_000, "Preço acima do limite permitido.");

const percent = z.number("Informe o percentual como número.").int().min(0).max(100);

const optionalUrl = z.string("Informe a URL como texto.").trim().max(500, "Use até 500 caracteres.")
  .refine((value) => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password;
    } catch {
      return false;
    }
  }, "Informe uma URL http(s) válida, sem usuário e senha.");

const legalSchema = z.object({
  companyName: z.string("Informe a razão social como texto.").trim().max(160, "Use até 160 caracteres."),
  cnpj: z.string("Informe o CNPJ como texto.").trim().max(20, "Use até 20 caracteres.")
    .refine((value) => !value || value.replace(/\D/g, "").length === 14, "Informe os 14 dígitos do CNPJ."),
  address: z.string("Informe o endereço como texto.").trim().max(240, "Use até 240 caracteres."),
  supportEmail: optionalEmail,
  dpoEmail: optionalEmail,
  jurisdiction: z.string("Informe a cidade/UF como texto.").trim().max(120, "Use até 120 caracteres."),
  priceMonthlyCents: cents,
  priceAnnualCents: cents,
  checkoutMonthlyUrl: optionalHttps,
  checkoutAnnualUrl: optionalHttps,
  affiliateUrl: optionalHttps,
  affiliateFirstPercent: percent,
  affiliateRecurringPercent: percent,
  affiliateAnnualPercent: percent,
  siteUrl: optionalUrl,
  storeUrl: optionalUrl,
  alertEmail: optionalEmail,
  requirePaidSubscription: z.boolean(),
  sightingRetentionDays: z.number("Informe a retenção em dias.").int()
    .min(1, "Use pelo menos 1 dia.").max(3650, "Use no máximo 3650 dias."),
  attributionRetentionDays: z.number("Informe a retenção em dias.").int()
    .min(30, "Use pelo menos 30 dias para manter a atribuição.").max(3650, "Use no máximo 3650 dias."),
  whatsappCostCents: z.number("Informe o custo em centavos.").int()
    .min(0, "O custo não pode ser negativo.").max(100_000, "Custo acima do limite."),
  whatsappMonthlyBudgetCents: z.number("Informe o orçamento em centavos.").int()
    .min(0, "O orçamento não pode ser negativo.").max(100_000_000, "Orçamento acima do limite."),
  vapidPublicKey: z.string("Informe a chave pública como texto.").trim().max(200, "Use até 200 caracteres."),
  vapidSubject: z.string("Informe o assunto VAPID como texto.").trim().max(300, "Use até 300 caracteres."),
});

async function currentSettings(): Promise<LegalSettings> {
  const row = await prisma.legalSettings.findUnique({ where: { id: "default" } });
  return row ? legalSettingsFromRow(row) : emptyLegalSettings;
}

/** Descreve o que mudou na oferta para a trilha de auditoria. */
function describeOfferChanges(before: LegalSettings, after: LegalSettings): string[] {
  const changes: string[] = [];
  if (before.priceMonthlyCents !== after.priceMonthlyCents) {
    changes.push(
      `preço mensal de ${formatBRL(before.priceMonthlyCents || 0, { decimals: 2 })} para ${formatBRL(after.priceMonthlyCents, { decimals: 2 })}`
    );
  }
  if (before.priceAnnualCents !== after.priceAnnualCents) {
    changes.push(
      `preço anual de ${formatBRL(before.priceAnnualCents || 0, { decimals: 2 })} para ${formatBRL(after.priceAnnualCents, { decimals: 2 })}`
    );
  }
  if (before.checkoutMonthlyUrl !== after.checkoutMonthlyUrl) changes.push("link do plano mensal");
  if (before.checkoutAnnualUrl !== after.checkoutAnnualUrl) changes.push("link do plano anual");
  if (before.affiliateUrl !== after.affiliateUrl) changes.push("link do programa de afiliados");
  if (
    before.affiliateFirstPercent !== after.affiliateFirstPercent ||
    before.affiliateRecurringPercent !== after.affiliateRecurringPercent ||
    before.affiliateAnnualPercent !== after.affiliateAnnualPercent
  ) {
    changes.push("percentuais de comissão");
  }
  return changes;
}

/** Descreve mudanças nas configurações operacionais do site. */
function describeSettingsChanges(before: LegalSettings, after: LegalSettings): string[] {
  const changes: string[] = [];
  if (before.siteUrl !== after.siteUrl) changes.push("URL do site");
  if (before.storeUrl !== after.storeUrl) changes.push("URL da loja");
  if (before.alertEmail !== after.alertEmail) changes.push("e-mail de alertas");
  if (before.requirePaidSubscription !== after.requirePaidSubscription) {
    changes.push(`exigir assinatura ${after.requirePaidSubscription ? "ativado" : "desativado"}`);
  }
  if (before.sightingRetentionDays !== after.sightingRetentionDays) {
    changes.push(`retenção de localizações para ${after.sightingRetentionDays} dias`);
  }
  if (before.attributionRetentionDays !== after.attributionRetentionDays) {
    changes.push(`retenção de atribuição para ${after.attributionRetentionDays} dias`);
  }
  if (before.whatsappCostCents !== after.whatsappCostCents) {
    changes.push(`custo de WhatsApp para ${formatBRL(after.whatsappCostCents, { decimals: 2 })}`);
  }
  if (before.whatsappMonthlyBudgetCents !== after.whatsappMonthlyBudgetCents) {
    changes.push(
      after.whatsappMonthlyBudgetCents > 0
        ? `orçamento mensal de WhatsApp para ${formatBRL(after.whatsappMonthlyBudgetCents, { decimals: 2 })}`
        : "orçamento mensal de WhatsApp sem limite"
    );
  }
  if (before.vapidPublicKey !== after.vapidPublicKey) changes.push("chave pública VAPID");
  if (before.vapidSubject !== after.vapidSubject) changes.push("assunto VAPID");
  return changes;
}

export async function GET() {
  const admin = await getAdminSession("legal.read");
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
  const admin = await getAdminSession("legal.write");
  if (!admin) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }

  const parsed = legalSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const before = await currentSettings();
  const data = parsed.data;
  const row = await prisma.legalSettings.upsert({
    where: { id: "default" },
    create: { id: "default", ...data, updatedBy: admin.email },
    update: { ...data, updatedBy: admin.email },
  });
  const settings = legalSettingsFromRow(row);

  const missing = missingLegalFields(settings);
  const offerChanges = describeOfferChanges(before, settings);
  const settingsChanges = describeSettingsChanges(before, settings);
  const summaryParts: string[] = [];
  if (offerChanges.length) summaryParts.push(`Atualizou a oferta: ${offerChanges.join(", ")}`);
  if (settingsChanges.length) summaryParts.push(`Atualizou configurações do site: ${settingsChanges.join(", ")}`);
  summaryParts.push(
    missing.length
      ? `Documentos legais ainda faltam: ${missing.map((field) => legalFieldLabels[field]).join(", ")}.`
      : "Documentos legais completos."
  );

  await recordAdminAction({
    adminEmail: admin.email,
    action: "legal_updated",
    targetType: "system",
    summary: summaryParts.join(". "),
  });

  return NextResponse.json({ settings, missingFields: missing });
}
