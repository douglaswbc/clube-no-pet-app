import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import {
  mercadopagoPaymentSnapshot,
  mercadopagoPreapprovalId,
  mercadopagoSignatureValid,
  mercadopagoSubscriptionSnapshot,
} from "./mercadopago";

const secret = "webhook-secret";
function signature(dataId: string, requestId: string, ts = "1700000000") {
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${ts};`;
  const v1 = createHmac("sha256", secret).update(manifest).digest("hex");
  return { signature: `ts=${ts},v1=${v1}`, requestId, dataId };
}

test("aceita assinatura de webhook calculada sobre o manifesto documentado", () => {
  const input = signature("123456", "req-1");
  assert.equal(mercadopagoSignatureValid({ ...input, secret }), true);
});

test("rejeita assinatura adulterada, incompleta ou com outro secret", () => {
  const input = signature("123456", "req-1");
  assert.equal(mercadopagoSignatureValid({ ...input, dataId: "999", secret }), false);
  assert.equal(mercadopagoSignatureValid({ ...input, requestId: "req-2", secret }), false);
  assert.equal(mercadopagoSignatureValid({ ...input, secret: "outro" }), false);
  assert.equal(mercadopagoSignatureValid({ dataId: "1", requestId: null, signature: "ts=1,v1=abc", secret }), false);
  assert.equal(mercadopagoSignatureValid({ dataId: "1", requestId: "r", signature: "v1=abc", secret }), false);
});

test("mapeia o estado da assinatura para o contrato de cobrança", () => {
  const authorized = mercadopagoSubscriptionSnapshot({
    id: "pre-1",
    status: "authorized",
    payer_email: "Tutor@Example.com",
    last_modified: "2026-01-10T12:00:00.000Z",
  });
  assert.ok(authorized);
  assert.equal(authorized.providerStatus, "authorized");
  assert.equal(authorized.email, "tutor@example.com");
  assert.equal(authorized.payment, null);

  assert.equal(
    mercadopagoSubscriptionSnapshot({ id: "pre-2", status: "paused", last_modified: "2026-01-10T12:00:00.000Z" })?.providerStatus,
    "paused",
  );
  assert.equal(
    mercadopagoSubscriptionSnapshot({ id: "pre-3", status: "cancelled", last_modified: "2026-01-10T12:00:00.000Z" })?.providerStatus,
    "cancelled",
  );
  assert.equal(mercadopagoSubscriptionSnapshot({ id: "pre-4", status: "authorized" }), null);
});

test("cobrança aprovada libera até a próxima cobrança do preapproval", () => {
  const snapshot = mercadopagoPaymentSnapshot({
    payment: {
      id: 987,
      status: "approved",
      transaction_amount: 19.9,
      currency_id: "BRL",
      date_approved: "2026-02-01T10:00:00.000Z",
      date_created: "2026-02-01T09:00:00.000Z",
    },
    preapproval: {
      id: "pre-1",
      payer_email: "tutor@example.com",
      next_payment_date: "2026-03-01T10:00:00.000Z",
    },
  });
  assert.ok(snapshot);
  assert.equal(snapshot.id, "pre-1");
  assert.equal(snapshot.offerAmountCents, 1990);
  assert.equal(snapshot.payment?.status, "approved");
  assert.equal(snapshot.payment?.paidUntil?.toISOString(), "2026-03-01T10:00:00.000Z");
});

test("estorno revoga o período pago e cobrança recusada é ignorada", () => {
  const refunded = mercadopagoPaymentSnapshot({
    payment: { id: 1, status: "refunded", date_approved: "2026-02-01T10:00:00.000Z" },
    preapproval: { id: "pre-1", next_payment_date: "2026-03-01T10:00:00.000Z" },
  });
  assert.equal(refunded?.payment?.status, "refunded");
  assert.equal(refunded?.payment?.paidUntil, null);

  assert.equal(
    mercadopagoPaymentSnapshot({ payment: { id: 2, status: "rejected", date_created: "2026-02-01T10:00:00.000Z" } }),
    null,
  );
});

test("extrai o preapproval do pagamento quando informado", () => {
  assert.equal(mercadopagoPreapprovalId({ id: 1, preapproval_id: "pre-1" }), "pre-1");
  assert.equal(mercadopagoPreapprovalId({ id: 2, metadata: { preapproval_id: "pre-2" } }), "pre-2");
  assert.equal(mercadopagoPreapprovalId({ id: 3 }), "");
});
