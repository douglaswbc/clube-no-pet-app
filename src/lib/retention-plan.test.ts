import test from "node:test";
import assert from "node:assert/strict";
import { planRetentionNudge, type RetentionSignals } from "./retention-plan";

const now = new Date("2026-12-12T12:00:00-03:00");

function signals(overrides: Partial<RetentionSignals> = {}): RetentionSignals {
  return {
    userId: "user-1",
    nome: "Ana",
    email: "ana@exemplo.com.br",
    subscriptionRenewsAt: null,
    benefitsAvailable: 0,
    redemptions: 0,
    pets: [
      {
        id: "pet-1",
        name: "Nina",
        birthDate: "2020-01-01",
        weight: "6",
        emergencyPhone: "(11) 90000-0000",
        tags: ["linked"],
        vaccinations: 2,
        weights: 3,
      },
    ],
    ...overrides,
  };
}

test("prioriza a renovação próxima da assinatura", () => {
  const nudge = planRetentionNudge(
    signals({ subscriptionRenewsAt: new Date("2026-12-15T12:00:00-03:00") }),
    now
  );
  assert.equal(nudge?.key, "renewal");
  assert.equal(nudge?.category, "subscription");
  assert.match(nudge?.body ?? "", /renova em/);
  assert.match(nudge?.dedupeKey ?? "", /2026-12/);
});

test("não antecipa renovação fora da janela de sete dias", () => {
  const nudge = planRetentionNudge(
    signals({ subscriptionRenewsAt: new Date("2026-12-30T12:00:00-03:00") }),
    now
  );
  assert.notEqual(nudge?.key, "renewal");
});

test("lembra quando o pet não tem tag vinculada", () => {
  const nudge = planRetentionNudge(signals({ pets: [{ ...signals().pets[0], tags: [] }] }), now);
  assert.equal(nudge?.key, "identification");
  assert.match(nudge?.body ?? "", /ainda não tem uma tag/);
});

test("lembra quando a tag está bloqueada ou revogada", () => {
  const nudge = planRetentionNudge(signals({ pets: [{ ...signals().pets[0], tags: ["revoked"] }] }), now);
  assert.equal(nudge?.key, "identification");
  assert.match(nudge?.body ?? "", /indisponível/);
});

test("lembra de completar dados faltantes do perfil", () => {
  const nudge = planRetentionNudge(
    signals({ pets: [{ ...signals().pets[0], weight: "", emergencyPhone: "" }] }),
    now
  );
  assert.equal(nudge?.key, "profile");
  assert.match(nudge?.body ?? "", /peso/);
  assert.match(nudge?.body ?? "", /telefone de emergência/);
});

test("lembra de registrar histórico de saúde e deixa claro que não substitui veterinário", () => {
  const nudge = planRetentionNudge(signals({ pets: [{ ...signals().pets[0], vaccinations: 0, weights: 0 }] }), now);
  assert.equal(nudge?.key, "health_history");
  assert.match(nudge?.body ?? "", /não substitui a avaliação/);
});

test("lembra de benefícios sem resgate apenas quando existem benefícios ativos", () => {
  const nudge = planRetentionNudge(signals({ benefitsAvailable: 2 }), now);
  assert.equal(nudge?.key, "benefits");
  assert.equal(planRetentionNudge(signals({ benefitsAvailable: 0 }), now), null);
  assert.equal(planRetentionNudge(signals({ benefitsAvailable: 2, redemptions: 1 }), now), null);
});

test("dedupe mensal muda a cada mês e é um lembrete por conta", () => {
  const november = planRetentionNudge(signals({ benefitsAvailable: 1 }), new Date("2026-11-12T12:00:00-03:00"));
  const december = planRetentionNudge(signals({ benefitsAvailable: 1 }), now);
  const identification = planRetentionNudge(signals({ pets: [{ ...signals().pets[0], tags: [] }] }), now);
  assert.notEqual(november?.dedupeKey, december?.dedupeKey);
  assert.match(december?.dedupeKey ?? "", /2026-12$/);
  assert.equal(december?.dedupeKey, identification?.dedupeKey);
});
