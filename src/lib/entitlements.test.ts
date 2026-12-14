import assert from "node:assert/strict";
import test from "node:test";
import {
  entitlementsFor,
  featureRequired,
  getFeatureLimit,
  hasFeature,
  petLimitReached,
  resolvePlanAccess,
  type Entitlements,
} from "./entitlements";
import { defaultPlan } from "./plans";
import type { PlanView } from "./plans";

const now = new Date("2026-12-14T12:00:00Z");
const future = new Date("2027-01-14T12:00:00Z");
const past = new Date("2026-11-14T12:00:00Z");

function plan(overrides: Partial<PlanView>): PlanView {
  return { ...defaultPlan(), ...overrides };
}

const free = plan({ id: "plan-free", slug: "essencial", name: "Essencial", isDefault: true, petLimit: 1 });
const plus = plan({
  id: "plan-plus",
  slug: "protecao-plus",
  name: "Proteção Plus",
  isDefault: false,
  petLimit: 3,
  features: { ...defaultPlan().features, "pet.documents": { enabled: true, limit: 10 } },
});
const plans = [free, plus];

test("sem assinatura, concessão ou conta antiga usa o plano gratuito", () => {
  const access = resolvePlanAccess({ plans, now });
  assert.equal(access.plan.id, free.id);
  assert.equal(access.source, "free");
  assert.equal(access.expiresAt, null);
});

test("assinatura vigente define o plano e a validade", () => {
  const access = resolvePlanAccess({
    plans,
    now,
    subscription: { planId: plus.id, status: "active", paidUntil: future },
  });
  assert.equal(access.plan.id, plus.id);
  assert.equal(access.source, "subscription");
  assert.equal(access.expiresAt, future);
});

test("assinatura vencida, reembolsada ou cancelada fora do prazo não libera", () => {
  for (const subscription of [
    { planId: plus.id, status: "active", paidUntil: past },
    { planId: plus.id, status: "refunded", paidUntil: future },
    { planId: plus.id, status: "canceled", paidUntil: past },
  ]) {
    assert.equal(resolvePlanAccess({ plans, now, subscription }).source, "free");
  }
});

test("cancelamento dentro do período pago mantém o plano até a data", () => {
  const access = resolvePlanAccess({
    plans,
    now,
    subscription: { planId: plus.id, status: "canceled", paidUntil: future },
  });
  assert.equal(access.plan.id, plus.id);
});

test("assinante antigo sem plano no catálogo mantém o Proteção Plus", () => {
  const access = resolvePlanAccess({
    plans,
    now,
    subscription: { planId: "plano-inexistente", status: "active", paidUntil: future },
  });
  assert.equal(access.plan.slug, "protecao-plus");
});

test("concessão vigente vence a assinatura e a conta antiga", () => {
  const access = resolvePlanAccess({
    plans,
    now,
    grant: { planId: plus.id, expiresAt: future, revokedAt: null },
    subscription: { planId: free.id, status: "active", paidUntil: future },
    legacyMember: true,
  });
  assert.equal(access.plan.id, plus.id);
  assert.equal(access.source, "grant");
  assert.equal(access.expiresAt, future);
});

test("concessão expirada ou revogada é ignorada", () => {
  for (const grant of [
    { planId: plus.id, expiresAt: past, revokedAt: null },
    { planId: plus.id, expiresAt: future, revokedAt: now },
  ]) {
    assert.equal(resolvePlanAccess({ plans, now, grant }).source, "free");
  }
});

test("conta antiga sem assinatura preserva o Proteção Plus", () => {
  const access = resolvePlanAccess({ plans, now, legacyMember: true });
  assert.equal(access.plan.slug, "protecao-plus");
  assert.equal(access.source, "legacy");
});

test("limites do plano são aplicados no servidor", () => {
  const access = resolvePlanAccess({ plans, now, subscription: { planId: plus.id, status: "active", paidUntil: future } });
  const full = entitlementsFor(access, 3);
  assert.equal(full.petLimit, 3);
  assert.equal(full.canCreatePet, false);
  assert.equal(full.hasPaidAccess, true);

  const room = entitlementsFor(resolvePlanAccess({ plans, now }), 0);
  assert.equal(room.petLimit, 1);
  assert.equal(room.canCreatePet, true);
  assert.equal(room.hasPaidAccess, false);
});

test("recursos e limites vêm das permissões do plano", () => {
  const access = resolvePlanAccess({ plans, now, subscription: { planId: plus.id, status: "active", paidUntil: future } });
  const entitlements = entitlementsFor(access, 1);
  assert.equal(hasFeature(entitlements, "pet.documents"), true);
  assert.equal(getFeatureLimit(entitlements, "pet.documents"), 10);
  assert.equal(hasFeature(entitlements, "pet.reminders"), false);
  assert.equal(getFeatureLimit(entitlements, "pet.reminders"), null);
});

test("respostas de recurso bloqueado e limite de pets são informativas e seguras", () => {
  const entitlements: Entitlements = entitlementsFor(resolvePlanAccess({ plans, now }), 1);
  const blocked = featureRequired("pet.documents", entitlements);
  assert.equal(blocked.code, "feature_required");
  assert.equal(blocked.feature, "pet.documents");
  assert.equal(blocked.currentPlan, free.slug);

  const reached = petLimitReached(entitlements);
  assert.equal(reached.code, "pet_limit_reached");
  assert.match(reached.error, /1 pet/);

  const plural = petLimitReached(entitlementsFor({ ...entitlements, plan: plus }, 3));
  assert.match(plural.error, /3 pets/);
});
