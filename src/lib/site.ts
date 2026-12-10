/** Endereço público usado em metadados, sitemap e links absolutos. */
export function resolveSiteUrl(settings: { siteUrl?: string } = {}) {
  const configured = settings.siteUrl?.trim() || process.env.NEXT_PUBLIC_SITE_URL?.trim();
  return (configured || "http://localhost:3000").replace(/\/$/, "");
}

/** Loja do Ateliê Nó Pet, usada no banner e como último fallback de compra. */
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
  checkoutMonthlyUrl: string;
  checkoutAnnualUrl: string;
  affiliateUrl: string;
  affiliateFirstPercent: number;
  affiliateRecurringPercent: number;
  affiliateAnnualPercent: number;
  storeUrl?: string;
}

/** Oferta já resolvida, pronta para as páginas públicas. */
export interface Offer {
  monthlyCents: number;
  annualCents: number;
  monthlyUrl: string;
  annualUrl: string;
  affiliateUrl: string;
  firstPercent: number;
  recurringPercent: number;
  annualPercent: number;
}

/**
 * Resolve preços e links da oferta. Preços e links vêm do banco (painel
 * administrativo); quando não configurados, usam o padrão do código e a loja
 * do Ateliê para nenhum botão ficar sem destino.
 */
export function buildOffer(settings: OfferSettings): Offer {
  const monthlyCents = settings.priceMonthlyCents > 0 ? settings.priceMonthlyCents : defaultPriceMonthlyCents;
  const annualCents = settings.priceAnnualCents > 0 ? settings.priceAnnualCents : defaultPriceAnnualCents;
  const storeUrl = resolveStoreUrl(settings);

  const monthlyUrl = settings.checkoutMonthlyUrl || storeUrl;
  const annualUrl = settings.checkoutAnnualUrl || monthlyUrl;

  return {
    monthlyCents,
    annualCents,
    monthlyUrl,
    annualUrl,
    affiliateUrl: settings.affiliateUrl || "",
    firstPercent: settings.affiliateFirstPercent,
    recurringPercent: settings.affiliateRecurringPercent,
    annualPercent: settings.affiliateAnnualPercent,
  };
}

export function isExternalUrl(url: string) {
  return /^https?:\/\//i.test(url);
}
