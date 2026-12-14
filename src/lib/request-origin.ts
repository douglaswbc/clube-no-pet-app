/**
 * Validação de origem para operações que alteram dados.
 *
 * Navegadores enviam `Origin` em requisições POST/PUT/PATCH/DELETE feitas por
 * JavaScript e em formulários de outros sites. Requisições sem `Origin` vêm de
 * clientes que não são navegadores (webhooks, cron, integrações internas) e
 * precisam da própria autenticação — por isso são permitidas aqui.
 *
 * A verificação é complementar ao cookie `SameSite` e nunca substitui a
 * autorização por sessão feita em cada rota.
 */
export interface OriginCheckInput {
  origin: string | null | undefined;
  host: string | null | undefined;
  forwardedHost?: string | null;
  siteUrl?: string | null;
  secFetchSite?: string | null;
}

function firstHost(value: string | null | undefined) {
  return value?.split(",")[0]?.trim().toLowerCase() || "";
}

export function isAllowedRequestOrigin(input: OriginCheckInput): boolean {
  const fetchSite = input.secFetchSite?.trim().toLowerCase();
  if (fetchSite === "cross-site") return false;

  const origin = input.origin?.trim();
  if (!origin) return true;

  let originHost: string;
  try {
    const url = new URL(origin);
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    originHost = url.host.toLowerCase();
  } catch {
    // Inclui o valor literal "null" (iframe isolado, arquivo local).
    return false;
  }

  const allowedHosts = new Set<string>();
  for (const value of [input.host, input.forwardedHost]) {
    const host = firstHost(value);
    if (host) allowedHosts.add(host);
  }

  if (input.siteUrl) {
    try {
      allowedHosts.add(new URL(input.siteUrl).host.toLowerCase());
    } catch {
      // URL pública inválida não amplia a lista de origens aceitas.
    }
  }

  return allowedHosts.has(originHost);
}
