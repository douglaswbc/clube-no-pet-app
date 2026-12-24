import assert from "node:assert/strict";
import test from "node:test";
import { classifyPlanChange, planRank } from "./plan-change";
import type { PlanView } from "./plans";

function plan(slug: string, sortOrder: number, overrides: Partial<PlanView> = {}): PlanView {
  return {
    id: `id-${slug}`,
    slug,
    name: slug,
    description: "",
    status: "active",
    visibility: "public",
    sortOrder,
    highlight: false,
    isDefault: slug === "essencial",
    petLimit: 1,
    tutorLimit: 1,
    storageMb: 50,
    version: 1,
    features: {},
    prices: [],
    ...overrides,
  } as PlanView;
}

const essencial = plan("essencial", 1);
const plus = plan("protecao-plus", 2);
const familia = plan("familia-pet", 3);
const plans = [essencial, plus, familia];

test("ordem comercial define os níveis dos planos", () => {
  assert.equal(planRank(plans, essencial), 0);
  assert.equal(planRank(plans, plus), 1);
  assert.equal(planRank(plans, familia), 2);
});

test("classifica assinatura, upgrade, downgrade e retorno ao gratuito", () => {
  assert.equal(
    classifyPlanChange({ plans, currentPlan: essencial, targetPlan: plus, hasActiveSubscription: false }),
    "subscribe",
  );
  assert.equal(
    classifyPlanChange({ plans, currentPlan: plus, targetPlan: familia, hasActiveSubscription: true }),
    "upgrade",
  );
  assert.equal(
    classifyPlanChange({ plans, currentPlan: familia, targetPlan: plus, hasActiveSubscription: true }),
    "downgrade",
  );
  assert.equal(
    classifyPlanChange({ plans, currentPlan: plus, targetPlan: essencial, hasActiveSubscription: true }),
    "to_free",
  );
  assert.equal(
    classifyPlanChange({ plans, currentPlan: familia, targetPlan: familia, hasActiveSubscription: true }),
    "same",
  );
  assert.equal(
    classifyPlanChange({ plans, currentPlan: familia, targetPlan: plus, hasActiveSubscription: false }),
    "subscribe",
  );
  assert.equal(
    classifyPlanChange({
      plans,
      currentPlan: plus,
      targetPlan: plan("rascunho", 4, { status: "draft" }),
      hasActiveSubscription: true,
    }),
    "invalid",
  );
});
