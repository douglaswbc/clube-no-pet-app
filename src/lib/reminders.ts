export const RECURRENCE_UNITS = ["none", "days", "weeks", "months", "years"] as const;
export type RecurrenceUnit = (typeof RECURRENCE_UNITS)[number];

export const RECURRENCE_LABELS: Record<RecurrenceUnit, string> = {
  none: "Não repetir",
  days: "dia(s)",
  weeks: "semana(s)",
  months: "mês(es)",
  years: "ano(s)",
};

export function isRecurrenceUnit(value: unknown): value is RecurrenceUnit {
  return typeof value === "string" && (RECURRENCE_UNITS as readonly string[]).includes(value);
}

function parseDate(value: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]) - 1, day: Number(match[3]) };
}

function formatUtcDate(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addRecurrence(baseDate: string, unit: RecurrenceUnit, count: number): string {
  const parsed = parseDate(baseDate);
  if (!parsed || unit === "none" || count <= 0) return baseDate;

  if (unit === "months" || unit === "years") {
    const monthOffset = unit === "months" ? count : count * 12;
    const targetMonthIndex = parsed.month + monthOffset;
    const targetYear = parsed.year + Math.floor(targetMonthIndex / 12);
    const targetMonth = ((targetMonthIndex % 12) + 12) % 12;
    const daysInTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
    const day = Math.min(parsed.day, daysInTargetMonth);
    return formatUtcDate(new Date(Date.UTC(targetYear, targetMonth, day)));
  }

  const date = new Date(Date.UTC(parsed.year, parsed.month, parsed.day));
  if (unit === "days") date.setUTCDate(date.getUTCDate() + count);
  if (unit === "weeks") date.setUTCDate(date.getUTCDate() + count * 7);

  return formatUtcDate(date);
}

export function recurrenceLabel(unit: string, count: number): string {
  if (!isRecurrenceUnit(unit) || unit === "none" || count <= 0) return "Não repete";
  return `A cada ${count} ${RECURRENCE_LABELS[unit]}`;
}

export function googleCalendarUrl(reminder: {
  title: string;
  category: string;
  nextDueDate: string;
  notes: string;
}): string {
  const parsed = parseDate(reminder.nextDueDate);
  if (!parsed) return "";
  const start = new Date(Date.UTC(parsed.year, parsed.month, parsed.day));
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);
  const compact = (date: Date) => formatUtcDate(date).replace(/-/g, "");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `${reminder.title} · ${reminder.category}`,
    dates: `${compact(start)}/${compact(end)}`,
    details: reminder.notes || "Lembrete do Clube Nó Pet",
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

function escapeIcs(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

export function reminderToIcs(reminder: {
  id: string;
  title: string;
  category: string;
  nextDueDate: string;
  notifyDaysBefore: number;
  notes: string;
  petName: string;
}): string {
  const parsed = parseDate(reminder.nextDueDate);
  const start = parsed ? new Date(Date.UTC(parsed.year, parsed.month, parsed.day)) : new Date();
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);
  const compact = (date: Date) => formatUtcDate(date).replace(/-/g, "");
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const alarm = reminder.notifyDaysBefore > 0
    ? [
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `DESCRIPTION:${escapeIcs(reminder.title)}`,
        `TRIGGER:-P${reminder.notifyDaysBefore}D`,
        "END:VALARM",
      ]
    : [];

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Clube No Pet//Lembretes//PT-BR",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${reminder.id}@clube-no-pet`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compact(start)}`,
    `DTEND;VALUE=DATE:${compact(end)}`,
    `SUMMARY:${escapeIcs(`${reminder.title} · ${reminder.petName}`)}`,
    `DESCRIPTION:${escapeIcs([reminder.category, reminder.notes].filter(Boolean).join(" - "))}`,
    ...alarm,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
