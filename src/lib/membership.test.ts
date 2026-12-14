import assert from "node:assert/strict";
import test from "node:test";
import { resolveMembership } from "./membership";

const paidUntil = new Date(Date.now() + 7 * 86_400_000);
const expired = new Date(Date.now() - 86_400_000);

test("assinatura ativa libera o acesso", () => {
  assert.equal(resolveMembership("automatic", [{ status: "active", paidUntil }]).allowed, true);
});

test("assinatura vencida bloqueia o acesso", () => {
  assert.equal(resolveMembership("automatic", [{ status: "active", paidUntil: expired }]).allowed, false);
});

test("cancelamento mantém o acesso até o fim do período pago", () => {
  assert.equal(resolveMembership("automatic", [{ status: "canceled", paidUntil }]).allowed, true);
});

test("reembolso bloqueia mesmo com data futura", () => {
  assert.equal(resolveMembership("automatic", [{ status: "refunded", paidUntil }]).allowed, false);
});

test("suspensão manual prevalece sobre assinatura ativa", () => {
  assert.equal(resolveMembership("blocked", [{ status: "active", paidUntil }]).allowed, false);
});

test("liberação manual prevalece sobre assinatura vencida", () => {
  assert.equal(resolveMembership("allowed", [{ status: "active", paidUntil: expired }]).allowed, true);
});

test("cadastro antigo sem cobrança continua liberado por padrão", () => {
  assert.equal(resolveMembership("automatic", []).allowed, true);
});

test("conta freemium mantém o Essencial após expiração, reembolso ou cancelamento", () => {
  for (const status of ["active", "refunded", "canceled"]) {
    assert.deepEqual(resolveMembership("automatic", [{ status, paidUntil: expired }], new Date(), true, false), {
      allowed: true, label: "Plano Essencial",
    });
  }
});

test("suspensão administrativa também bloqueia contas freemium", () => {
  assert.equal(resolveMembership("blocked", [], new Date(), false, false).allowed, false);
});

test("concessão vigente permite acesso legado vencido sem ignorar suspensão", () => {
  const subscriptions = [{ status: "refunded", paidUntil: expired }];
  assert.equal(resolveMembership("automatic", subscriptions, new Date(), true, true, true).allowed, true);
  assert.equal(resolveMembership("blocked", subscriptions, new Date(), true, true, true).allowed, false);
  assert.equal(resolveMembership("automatic", subscriptions, new Date(), true, true, false).allowed, false);
});
