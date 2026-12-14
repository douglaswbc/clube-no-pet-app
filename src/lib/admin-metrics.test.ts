import assert from "node:assert/strict";
import test from "node:test";
import { metricsPeriod, normalizedRevenue } from "./admin-metrics";
import { adminDate, adminDateRange, petFilters } from "./admin-filters";

test("período usa o dia de São Paulo e fim exclusivo", () => {
  const period = metricsPeriod(new URLSearchParams("period=today"), new Date("2026-12-11T01:00:00Z"));
  assert.equal(period?.from, "2026-12-10");
  assert.equal(period?.range.gte?.toISOString(), "2026-12-10T03:00:00.000Z");
  assert.equal(period?.range.lt?.toISOString(), "2026-12-11T03:00:00.000Z");
});
test("filtros recusam datas inexistentes, janelas invertidas e consultas excessivas", () => {
  assert.equal(adminDate.safeParse("2026-02-30").success, false);
  assert.equal(metricsPeriod(new URLSearchParams("period=custom&from=2025-01-01&to=2026-12-01")), null);
  assert.equal(metricsPeriod(new URLSearchParams("period=custom&from=2026-12-02&to=2026-12-01")), null);
  assert.equal(petFilters.safeParse({ lost: "sim" }).success, false);
  assert.equal(petFilters.safeParse({ q: "x".repeat(121) }).success, false);
  assert.deepEqual(adminDateRange("", ""), {});
});
test("MRR normaliza o preço contratado e separa condições desconhecidas", () => {
  assert.deepEqual(
    normalizedRevenue([
      { planSnapshotInterval: "month", planSnapshotPriceCents: 990, count: 2 },
      { planSnapshotInterval: "year", planSnapshotPriceCents: 9700, count: 1 },
      { planSnapshotInterval: "", planSnapshotPriceCents: 0, count: 3 },
    ]),
    { monthlyCents: 2788, annualizedCents: 33460, included: 3, unknown: 3 },
  );
});
