/**
 * Conversões entre reais digitados no painel e centavos gravados no banco.
 * Trabalhar em centavos evita erros de arredondamento ao formatar os preços
 * na página de vendas, nos documentos legais e no JSON-LD.
 */

/** Converte "67", "67,00", "67.00" ou "R$ 67,00" em centavos. Retorna 0 quando não há número. */
export function brlToCents(input: string): number {
  const cleaned = input.replace(/[^\d,.-]/g, "").trim();
  if (!cleaned) return 0;

  const normalized = cleaned.includes(",")
    ? cleaned.replace(/\./g, "").replace(",", ".")
    : cleaned;

  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0) return 0;

  return Math.round(value * 100);
}

/** Formata centavos para edição no painel, no padrão "67,00". */
export function centsToBrlInput(cents: number): string {
  if (!Number.isFinite(cents) || cents <= 0) return "";
  return (cents / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Formata centavos em reais.
 * - `decimals: "auto"` (padrão) esconde os centavos quando o valor é redondo: R$ 67.
 * - `decimals: 2` força os centavos, para valores de comissão e mensalidades equivalentes.
 */
export function formatBRL(cents: number, options: { decimals?: "auto" | 2 } = {}): string {
  const decimals = options.decimals === 2 ? 2 : cents % 100 === 0 ? 0 : 2;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(cents / 100);
}

/** Valor mensal equivalente a um plano anual, arredondado ao centavo. */
export function monthlyFromAnnual(annualCents: number): number {
  return Math.round(annualCents / 12);
}

/** Taxa da Hotmart usada apenas para exemplos na página de afiliados (9,9% + R$ 2,49). */
export function hotmartFeeCents(priceCents: number): number {
  return Math.round(priceCents * 0.099 + 249);
}
