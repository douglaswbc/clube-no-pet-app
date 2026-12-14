import { prisma } from "@/lib/prisma";
import type { OfferSettings } from "@/lib/site";

/**
 * Dados cadastrais exibidos nos documentos legais. O painel administrativo
 * edita estes campos; quando um deles está vazio, a página pública mostra
 * um marcador `[PREENCHER: ...]` e o aviso de documento em revisão.
 */
export const legalFields = [
  "companyName",
  "cnpj",
  "address",
  "supportEmail",
  "dpoEmail",
  "jurisdiction",
] as const;

export type LegalField = (typeof legalFields)[number];

export const legalFieldLabels: Record<LegalField, string> = {
  companyName: "razão social",
  cnpj: "CNPJ",
  address: "endereço",
  supportEmail: "e-mail de suporte",
  dpoEmail: "e-mail do encarregado",
  jurisdiction: "cidade/UF",
};

export const legalFieldHelp: Record<LegalField, string> = {
  companyName: "Nome empresarial completo que consta no CNPJ.",
  cnpj: "14 dígitos. Pode incluir pontos, barra e hífen.",
  address: "Endereço completo da sede: rua, número, complemento, bairro, cidade e UF.",
  supportEmail: "Canal de atendimento para dúvidas, cancelamento e reembolso.",
  dpoEmail: "Contato do encarregado pelo tratamento de dados (LGPD).",
  jurisdiction: "Comarca dos Termos de Uso, no formato Cidade/UF.",
};

export interface LegalSettings extends OfferSettings {
  companyName: string;
  cnpj: string;
  address: string;
  supportEmail: string;
  dpoEmail: string;
  jurisdiction: string;
  siteUrl: string;
  storeUrl: string;
  alertEmail: string;
  requirePaidSubscription: boolean;
  sightingRetentionDays: number;
  attributionRetentionDays: number;
  whatsappCostCents: number;
  whatsappMonthlyBudgetCents: number;
  vapidPublicKey: string;
  vapidSubject: string;
  updatedAt: string | null;
  updatedBy: string;
}

export const emptyLegalSettings: LegalSettings = {
  companyName: "",
  cnpj: "",
  address: "",
  supportEmail: "",
  dpoEmail: "",
  jurisdiction: "",
  priceMonthlyCents: 0,
  priceAnnualCents: 0,
  checkoutMonthlyUrl: "",
  checkoutAnnualUrl: "",
  affiliateUrl: "",
  affiliateFirstPercent: 50,
  affiliateRecurringPercent: 20,
  affiliateAnnualPercent: 20,
  siteUrl: "",
  storeUrl: "",
  alertEmail: "",
  requirePaidSubscription: false,
  sightingRetentionDays: 365,
  attributionRetentionDays: 730,
  whatsappCostCents: 0,
  whatsappMonthlyBudgetCents: 0,
  vapidPublicKey: "",
  vapidSubject: "",
  updatedAt: null,
  updatedBy: "",
};

export function legalSettingsFromRow(row: {
  companyName: string;
  cnpj: string;
  address: string;
  supportEmail: string;
  dpoEmail: string;
  jurisdiction: string;
  priceMonthlyCents: number;
  priceAnnualCents: number;
  checkoutMonthlyUrl: string;
  checkoutAnnualUrl: string;
  affiliateUrl: string;
  affiliateFirstPercent: number;
  affiliateRecurringPercent: number;
  affiliateAnnualPercent: number;
  siteUrl: string;
  storeUrl: string;
  alertEmail: string;
  requirePaidSubscription: boolean;
  sightingRetentionDays: number;
  attributionRetentionDays: number;
  whatsappCostCents: number;
  whatsappMonthlyBudgetCents: number;
  vapidPublicKey: string;
  vapidSubject: string;
  updatedAt: Date;
  updatedBy: string;
}): LegalSettings {
  return {
    companyName: row.companyName,
    cnpj: row.cnpj,
    address: row.address,
    supportEmail: row.supportEmail,
    dpoEmail: row.dpoEmail,
    jurisdiction: row.jurisdiction,
    priceMonthlyCents: row.priceMonthlyCents,
    priceAnnualCents: row.priceAnnualCents,
    checkoutMonthlyUrl: row.checkoutMonthlyUrl,
    checkoutAnnualUrl: row.checkoutAnnualUrl,
    affiliateUrl: row.affiliateUrl,
    affiliateFirstPercent: row.affiliateFirstPercent,
    affiliateRecurringPercent: row.affiliateRecurringPercent,
    affiliateAnnualPercent: row.affiliateAnnualPercent,
    siteUrl: row.siteUrl,
    storeUrl: row.storeUrl,
    alertEmail: row.alertEmail,
    requirePaidSubscription: row.requirePaidSubscription,
    sightingRetentionDays: row.sightingRetentionDays,
    attributionRetentionDays: row.attributionRetentionDays,
    whatsappCostCents: row.whatsappCostCents,
    whatsappMonthlyBudgetCents: row.whatsappMonthlyBudgetCents,
    vapidPublicKey: row.vapidPublicKey,
    vapidSubject: row.vapidSubject,
    updatedAt: row.updatedAt.toISOString(),
    updatedBy: row.updatedBy,
  };
}

export async function getLegalSettings(): Promise<LegalSettings> {
  try {
    const row = await prisma.legalSettings.findUnique({ where: { id: "default" } });
    return row ? legalSettingsFromRow(row) : emptyLegalSettings;
  } catch (error) {
    // O documento público nunca deve quebrar por indisponibilidade do banco.
    console.error("Falha ao carregar os dados dos documentos legais.", error);
    return emptyLegalSettings;
  }
}

/** Retenção dos registros de localização: banco primeiro, depois ambiente. */
export async function getSightingRetentionDays(): Promise<number> {
  try {
    const row = await prisma.legalSettings.findUnique({
      where: { id: "default" },
      select: { sightingRetentionDays: true },
    });
    if (row && row.sightingRetentionDays > 0) return row.sightingRetentionDays;
  } catch {
    // Sem banco disponível, usa o fallback do ambiente.
  }
  return Math.max(1, Number(process.env.SIGHTING_RETENTION_DAYS || 365) || 365);
}

/** Retenção dos registros de atribuição: banco primeiro, depois ambiente. */
export async function getAttributionRetentionDays(): Promise<number> {
  try {
    const row = await prisma.legalSettings.findUnique({
      where: { id: "default" },
      select: { attributionRetentionDays: true },
    });
    if (row && row.attributionRetentionDays > 0) return row.attributionRetentionDays;
  } catch {
    // Sem banco disponível, usa o fallback do ambiente.
  }
  return Math.max(1, Number(process.env.ATTRIBUTION_RETENTION_DAYS || 730) || 730);
}

export function missingLegalFields(settings: LegalSettings): LegalField[] {
  return legalFields.filter((field) => !settings[field].trim());
}

/** Campos da oferta que ainda usam o padrão do código ou não têm link configurado. */
export function missingOfferFields(settings: LegalSettings): string[] {
  const missing: string[] = [];
  if (settings.priceMonthlyCents <= 0) missing.push("preço do plano mensal");
  if (settings.priceAnnualCents <= 0) missing.push("preço do plano anual");
  if (!settings.checkoutMonthlyUrl.trim()) missing.push("link do plano mensal");
  if (!settings.checkoutAnnualUrl.trim()) missing.push("link do plano anual");
  if (!settings.affiliateUrl.trim()) missing.push("link do programa de afiliados");
  return missing;
}

export function legalValue(settings: LegalSettings, field: LegalField): string {
  return settings[field].trim();
}

/** Formata o CNPJ apenas para exibição, mantendo o valor gravado como digitado. */
export function formatCnpj(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.length !== 14) return value;
  return digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
}
