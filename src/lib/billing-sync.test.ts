import assert from "node:assert/strict";
import test from "node:test";
import { nextBillingState, pendingPlanApplies, type BillingSnapshot } from "./billing-sync";

const start = Date.UTC(2026, 0, 10);
const day = 86_400_000;

function snapshot(overrides: Partial<BillingSnapshot> = {}): BillingSnapshot {
  return {
    id: "SUB-1",
    email: "tutor@example.com",
    providerStatus: "authorized",
    providerUpdatedAt: new Date(start),
    payment: {
      id: "PAY-1",
      status: "approved",
      periodAt: new Date(start),
      updatedAt: new Date(start),
      paidUntil: new Date(start + 30 * day),
    },
    ...overrides,
  };
}

test("primeira compra aprovada ativa a assinatura", () => {
  const state = nextBillingState(null, snapshot());
  assert.equal(state.status, "active");
  assert.equal(state.email, "tutor@example.com");
  assert.equal(state.paidUntil?.getTime(), start + 30 * day);
});

test("reembolso da cobrança vigente revoga o período", () => {
  const active = nextBillingState(null, snapshot());
  const refunded = nextBillingState(
    active,
    snapshot({
      providerUpdatedAt: new Date(start + day),
      payment: {
        id: "PAY-1",
        status: "refunded",
        periodAt: new Date(start),
        updatedAt: new Date(start + day),
        paidUntil: null,
      },
    })
  );
  assert.equal(refunded.status, "refunded");
  assert.equal(refunded.paidUntil, null);
});

test("reembolso prevalece sobre aprovação da mesma cobrança no mesmo instante", () => {
  const approved = snapshot();
  const reversal = snapshot({
    providerStatus: null,
    payment: { ...approved.payment!, status: "refunded", paidUntil: null },
  });
  const refunded = nextBillingState(nextBillingState(null, reversal), approved);
  assert.equal(refunded.status, "refunded");
  assert.equal(refunded.paidUntil, null);
});

test("cancelamento mantém o período já pago", () => {
  const active = nextBillingState(null, snapshot());
  const canceled = nextBillingState(
    active,
    snapshot({
      providerStatus: "cancelled",
      providerUpdatedAt: new Date(start + 2 * day),
      payment: null,
    })
  );
  assert.equal(canceled.status, "canceled");
  assert.equal(canceled.paidUntil?.getTime(), start + 30 * day);
});

test("pausa vira past_due", () => {
  const active = nextBillingState(null, snapshot());
  const paused = nextBillingState(
    active,
    snapshot({ providerStatus: "paused", providerUpdatedAt: new Date(start + 3 * day), payment: null })
  );
  assert.equal(paused.status, "past_due");
});

test("evento mais antigo não reativa uma assinatura cancelada", () => {
  const canceled = nextBillingState(
    null,
    snapshot({ providerStatus: "cancelled", providerUpdatedAt: new Date(start + 10 * day), payment: null })
  );
  const stale = nextBillingState(
    canceled,
    snapshot({ providerUpdatedAt: new Date(start + day) })
  );
  assert.equal(stale.providerStatus, "cancelled");
  assert.equal(stale.status, "canceled");
});

test("renovação posterior substitui o período pago", () => {
  const active = nextBillingState(null, snapshot());
  const renewed = nextBillingState(
    active,
    snapshot({
      providerUpdatedAt: new Date(start + 30 * day),
      payment: {
        id: "PAY-2",
        status: "approved",
        periodAt: new Date(start + 30 * day),
        updatedAt: new Date(start + 30 * day),
        paidUntil: new Date(start + 60 * day),
      },
    })
  );
  assert.equal(renewed.status, "active");
  assert.equal(renewed.paidUntil?.getTime(), start + 60 * day);
});

test("mudança agendada só vale na cobrança aprovada da data efetiva", () => {
  const current = { pendingPlanId: "plan-familia", pendingEffectiveAt: new Date(start + 30 * day) };
  assert.equal(
    pendingPlanApplies(current, { status: "approved", periodAt: new Date(start + 30 * day) }),
    true,
  );
  assert.equal(
    pendingPlanApplies(current, { status: "approved", periodAt: new Date(start + 29 * day) }),
    false,
  );
  assert.equal(
    pendingPlanApplies(current, { status: "refunded", periodAt: new Date(start + 30 * day) }),
    false,
  );
  assert.equal(pendingPlanApplies(null, { status: "approved", periodAt: new Date(start) }), false);
  assert.equal(
    pendingPlanApplies({ pendingPlanId: "plan-plus", pendingEffectiveAt: null }, { status: "approved", periodAt: new Date(start) }),
    true,
  );
});
