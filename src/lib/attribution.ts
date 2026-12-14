import { normalizeReferralCode } from "@/lib/partner-ref";

/**
 * Regras de atribuição (documentadas em docs/ATRIBUICAO.md):
 * - First-touch: a primeira origem registrada para uma conta é mantida.
 * - Só aceitamos parâmetros de campanha públicos (UTMs e código de indicação).
 * - Valores que pareçam e-mail, telefone ou documento são descartados para não
 *   armazenar dados pessoais em parâmetros de campanha.
 * - Nada de fingerprinting: apenas o que o navegador envia na URL.
 */

const controlChars = /[\u0000-\u001F\u007F]/g;

function sanitize(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  const clean = value.replace(controlChars, "").trim();
  if (!clean) return "";
  // Evita armazenar PII em parâmetros de campanha.
  if (clean.includes("@")) return "";
  if (/^\+?\d[\d\s().-]{7,}$/.test(clean)) return "";
  if (/^\d{3}\.?\d{3}\.?\d{3}-?\d{2}$/.test(clean)) return "";
  return clean.slice(0, max);
}

export interface AttributionInput {
  referralCode?: unknown;
  utmSource?: unknown;
  utmMedium?: unknown;
  utmCampaign?: unknown;
  utmContent?: unknown;
  utmTerm?: unknown;
}

export interface Attribution {
  referralCode: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent: string;
  utmTerm: string;
}

export function normalizeAttribution(input: AttributionInput): Attribution {
  return {
    referralCode: normalizeReferralCode(typeof input.referralCode === "string" ? input.referralCode : ""),
    utmSource: sanitize(input.utmSource, 80),
    utmMedium: sanitize(input.utmMedium, 80),
    utmCampaign: sanitize(input.utmCampaign, 120),
    utmContent: sanitize(input.utmContent, 120),
    utmTerm: sanitize(input.utmTerm, 120),
  };
}

export function hasAttribution(attribution: Attribution) {
  return Boolean(
    attribution.referralCode ||
      attribution.utmSource ||
      attribution.utmMedium ||
      attribution.utmCampaign ||
      attribution.utmContent ||
      attribution.utmTerm
  );
}
