/** Endereço público usado em metadados, sitemap e links absolutos. */
export function resolveSiteUrl(settings: { siteUrl?: string } = {}) {
  const configured = settings.siteUrl?.trim() || process.env.NEXT_PUBLIC_SITE_URL?.trim();
  return (configured || "http://localhost:3000").replace(/\/$/, "");
}

/** Loja do Ateliê Nó Pet, usada no banner e no rodapé. */
export function resolveStoreUrl(settings: { storeUrl?: string } = {}) {
  return settings.storeUrl?.trim() || process.env.NEXT_PUBLIC_STORE_URL?.trim() || defaultStoreUrl;
}

export const defaultStoreUrl = "https://atelienopet.com.br";

/**
 * Preços padrão do clube. São usados apenas quando o painel administrativo
 * ainda não configurou a oferta (preço zero no banco).
 */
export const defaultPriceMonthlyCents = 6700;
export const defaultPriceAnnualCents = 59700;

/** Campos da oferta que o painel administrativo controla. */
export interface OfferSettings {
  priceMonthlyCents: number;
  priceAnnualCents: number;
  affiliateUrl: string;
  affiliateFirstPercent: number;
  affiliateRecurringPercent: number;
  affiliateAnnualPercent: number;
}

/** Oferta já resolvida, pronta para as páginas públicas. */
export interface Offer {
  monthlyCents: number;
  annualCents: number;
  affiliateUrl: string;
  firstPercent: number;
  recurringPercent: number;
  annualPercent: number;
}

/** Resolve preços e links da oferta com o padrão do código quando não configurados. */
export function buildOffer(settings: OfferSettings): Offer {
  return {
    monthlyCents: settings.priceMonthlyCents > 0 ? settings.priceMonthlyCents : defaultPriceMonthlyCents,
    annualCents: settings.priceAnnualCents > 0 ? settings.priceAnnualCents : defaultPriceAnnualCents,
    affiliateUrl: settings.affiliateUrl || "",
    firstPercent: settings.affiliateFirstPercent,
    recurringPercent: settings.affiliateRecurringPercent,
    annualPercent: settings.affiliateAnnualPercent,
  };
}

export function isExternalUrl(url: string) {
  return /^https?:\/\//i.test(url);
}
