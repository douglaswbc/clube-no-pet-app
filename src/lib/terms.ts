export const termsVersion = "2026-12-2";

export const legalPaths = {
  terms: "/legal/termos",
  privacy: "/legal/privacidade",
  refund: "/legal/reembolso",
} as const;

export function needsTermsAcceptance(user: {
  termsAcceptedAt?: string | Date | null;
  termsVersion?: string | null;
}) {
  return !user.termsAcceptedAt || (user.termsVersion ?? "") !== termsVersion;
}
