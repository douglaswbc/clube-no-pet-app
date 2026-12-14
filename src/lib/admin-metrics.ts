import { adminDate, adminDateRange } from "./admin-filters";
import { todayInSaoPaulo } from "./sao-paulo-date";

export function metricsPeriod(params: URLSearchParams, now = new Date()) {
  const today = todayInSaoPaulo(now);
  const period = params.get("period") || "30";
  let from = today;
  let to = today;
  if (["7", "30", "90"].includes(period)) {
    from = new Date(new Date(`${today}T12:00:00Z`).getTime() - (Number(period) - 1) * 86_400_000)
      .toISOString()
      .slice(0, 10);
  } else if (period === "month") from = today.slice(0, 8) + "01";
  else if (period === "custom") {
    from = params.get("from") || "";
    to = params.get("to") || "";
    if (!from || !to || !adminDate.safeParse(from).success || !adminDate.safeParse(to).success) return null;
  } else if (period !== "today") return null;
  const days = (new Date(`${to}T12:00:00Z`).valueOf() - new Date(`${from}T12:00:00Z`).valueOf()) / 86_400_000;
  if (days < 0 || days > 365 || to > today) return null;
  return { from, to, range: adminDateRange(from, to) };
}

export function normalizedRevenue(
  groups: { planSnapshotInterval: string; planSnapshotPriceCents: number; count: number }[],
) {
  let monthlyCents = 0;
  let included = 0;
  let unknown = 0;
  for (const group of groups) {
    if (!["month", "year"].includes(group.planSnapshotInterval) || group.planSnapshotPriceCents <= 0) {
      unknown += group.count;
      continue;
    }
    monthlyCents += (group.planSnapshotPriceCents * group.count) / (group.planSnapshotInterval === "year" ? 12 : 1);
    included += group.count;
  }
  return { monthlyCents: Math.round(monthlyCents), annualizedCents: Math.round(monthlyCents * 12), included, unknown };
}
