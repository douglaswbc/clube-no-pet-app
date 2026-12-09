/** Endereço público usado em metadados, sitemap e links absolutos. */
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

/** Loja do Ateliê Nó Pet, usada no banner e como último fallback de compra. */
export const storeUrl = process.env.NEXT_PUBLIC_STORE_URL || "https://atelienopet.com.br";

/** Preço público da assinatura mensal. */
export const priceLabel = "R$ 29,90";
export const priceAmount = "29.90";

/**
 * Link de compra da assinatura.
 * Prioriza o checkout da Hotmart; se ainda não estiver configurado, usa o portal
 * de renovação e, por último, a loja do Ateliê para não deixar o botão sem destino.
 */
export function subscriptionCheckoutUrl() {
  return (
    process.env.NEXT_PUBLIC_CHECKOUT_URL ||
    process.env.SUBSCRIPTION_RENEWAL_URL ||
    storeUrl
  );
}

export function isExternalUrl(url: string) {
  return /^https?:\/\//i.test(url);
}
