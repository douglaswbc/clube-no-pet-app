import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import {
  MercadoPagoApiError,
  mercadopagoCheckoutUrl,
  mercadopagoCreateSubscription,
  mercadopagoPaymentSnapshot,
  mercadopagoPreapprovalId,
  mercadopagoSignatureValid,
  mercadopagoSubscriptionSnapshot,
  mercadopagoUpdatePreapproval,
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

test("prefere o init_point de produção e aceita o de sandbox", () => {
  assert.equal(
    mercadopagoCheckoutUrl({ init_point: "https://mp/checkout", sandbox_init_point: "https://mp/sandbox" }),
    "https://mp/checkout",
  );
  assert.equal(mercadopagoCheckoutUrl({ init_point: " ", sandbox_init_point: "https://mp/sandbox" }), "https://mp/sandbox");
  assert.equal(mercadopagoCheckoutUrl({}), "");
});

test("cria a assinatura pendente com payer_email e external_reference da intenção", async () => {
  const originalFetch = globalThis.fetch;
  let capturedUrl = "";
  let capturedInit: RequestInit | undefined;
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    capturedUrl = String(url);
    capturedInit = init;
    return new Response(JSON.stringify({ id: "pre-1", init_point: "https://mp/checkout" }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  try {
    const checkout = await mercadopagoCreateSubscription(
      {
        planName: "Proteção Plus",
        amountCents: 6700,
        interval: "year",
        externalReference: "intent-1",
        payerEmail: "tutor@example.com",
        backUrl: "https://clube.example/app?tab=conta",
      },
      "access-token",
    );
    assert.equal(checkout.id, "pre-1");
    assert.equal(checkout.checkoutUrl, "https://mp/checkout");
    assert.equal(capturedUrl, "https://api.mercadopago.com/preapproval");
    const headers = capturedInit?.headers as Record<string, string>;
    assert.equal(headers.Authorization, "Bearer access-token");
    const body = JSON.parse(String(capturedInit?.body)) as Record<string, unknown>;
    assert.equal(body.external_reference, "intent-1");
    assert.equal(body.payer_email, "tutor@example.com");
    assert.equal(body.status, "pending");
    assert.equal(body.back_url, "https://clube.example/app?tab=conta");
    assert.deepEqual(body.auto_recurring, {
      frequency: 12,
      frequency_type: "months",
      transaction_amount: 67,
      currency_id: "BRL",
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("atualiza o valor da assinatura existente sem trocar a periodicidade", async () => {
  const originalFetch = globalThis.fetch;
  let capturedUrl = "";
  let capturedInit: RequestInit | undefined;
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    capturedUrl = String(url);
    capturedInit = init;
    return new Response(JSON.stringify({ id: "pre-1", status: "authorized" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  try {
    await mercadopagoUpdatePreapproval("pre-1", "access-token", { transactionAmountCents: 1990 });
    assert.equal(capturedUrl, "https://api.mercadopago.com/preapproval/pre-1");
    assert.equal(capturedInit?.method, "PUT");
    const body = JSON.parse(String(capturedInit?.body)) as Record<string, unknown>;
    assert.deepEqual(body, {
      auto_recurring: { transaction_amount: 19.9, currency_id: "BRL" },
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("erro do provedor preserva status, código e request-id para diagnóstico", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => new Response(
    JSON.stringify({ message: "Invalid request", error: "rejected_by_regulations_collector_non_compliant" }),
    { status: 400, headers: { "Content-Type": "application/json", "x-request-id": "req-9" } },
  )) as typeof fetch;
  try {
    await assert.rejects(
      mercadopagoCreateSubscription(
        {
          planName: "Proteção Plus",
          amountCents: 990,
          interval: "month",
          externalReference: "intent-1",
          payerEmail: "tutor@example.com",
          backUrl: "https://clube.example/app?tab=conta&section=planos",
        },
        "access-token",
      ),
      (error: unknown) => {
        assert.ok(error instanceof MercadoPagoApiError);
        assert.equal(error.status, 400);
        assert.equal(error.code, "rejected_by_regulations_collector_non_compliant");
        assert.equal(error.requestId, "req-9");
        return true;
      },
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
