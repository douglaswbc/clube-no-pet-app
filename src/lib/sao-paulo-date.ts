const formatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Data de hoje no fuso America/Sao_Paulo, no formato YYYY-MM-DD. */
export function todayInSaoPaulo(now = new Date()): string {
  return formatter.format(now);
}

/** Converte YYYY-MM-DD em milissegundos UTC à meia-noite, para comparar dias. */
export function parseDateAsUtcMidnight(dateStr: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function daysBetweenDates(from: string, to: string): number | null {
  const fromUtc = parseDateAsUtcMidnight(from);
  const toUtc = parseDateAsUtcMidnight(to);
  if (fromUtc === null || toUtc === null) return null;
  return Math.round((toUtc - fromUtc) / 86_400_000);
}
