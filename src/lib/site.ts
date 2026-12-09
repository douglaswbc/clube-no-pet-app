/** Endereço público usado em metadados, sitemap e links absolutos. */
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

/** Loja do Ateliê Nó Pet, usada no banner e como último fallback de compra. */
export const storeUrl = process.env.NEXT_PUBLIC_STORE_URL || "https://atelienopet.com.br";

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
 * Resolve preços e links da oferta.
 * O painel tem prioridade; em seguida vêm as variáveis de ambiente e, por
 * último, a loja do Ateliê, para nenhum botão ficar sem destino.
 */
export function buildOffer(settings: OfferSettings): Offer {
  const monthlyCents = settings.priceMonthlyCents > 0 ? settings.priceMonthlyCents : defaultPriceMonthlyCents;
  const annualCents = settings.priceAnnualCents > 0 ? settings.priceAnnualCents : defaultPriceAnnualCents;

  const monthlyUrl =
    settings.checkoutMonthlyUrl ||
    process.env.NEXT_PUBLIC_CHECKOUT_MONTHLY_URL ||
    process.env.NEXT_PUBLIC_CHECKOUT_URL ||
    process.env.SUBSCRIPTION_RENEWAL_URL ||
    storeUrl;

  const annualUrl = settings.checkoutAnnualUrl || process.env.NEXT_PUBLIC_CHECKOUT_ANNUAL_URL || monthlyUrl;

  return {
    monthlyCents,
    annualCents,
    monthlyUrl,
    annualUrl,
    affiliateUrl: settings.affiliateUrl || process.env.NEXT_PUBLIC_AFFILIATE_URL || "",
    firstPercent: settings.affiliateFirstPercent,
    recurringPercent: settings.affiliateRecurringPercent,
    annualPercent: settings.affiliateAnnualPercent,
  };
}

export function isExternalUrl(url: string) {
  return /^https?:\/\//i.test(url);
}
