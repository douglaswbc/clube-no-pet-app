import assert from "node:assert/strict";
import test from "node:test";
import { hotmartBillingSnapshot, hotmartNotice } from "./hotmart";

const productId = "123456";
const day = 86_400_000;
const orderDate = Date.UTC(2026, 0, 10);
const nextCharge = orderDate + 30 * day;

function approvedNotice(overrides: Record<string, unknown> = {}) {
  return hotmartNotice.parse({
    id: "event-1",
    version: "2.0.0",
    event: "PURCHASE_APPROVED",
    creation_date: orderDate + 1000,
    data: {
      product: { id: Number(productId) },
      buyer: { email: "tutor@example.com" },
      subscription: {
        status: "ACTIVE",
        subscriber: { code: "SUB-1", email: "tutor@example.com" },
      },
      purchase: {
        transaction: "PAY-1",
        order_date: orderDate,
        approved_date: orderDate + 2000,
        date_next_charge: nextCharge,
        price: { value: 29.9 },
      },
      ...overrides,
    },
  });
}

test("compra aprovada libera o período até a próxima cobrança", () => {
  const snapshot = hotmartBillingSnapshot(approvedNotice(), productId);
  assert.ok(snapshot);
  assert.equal(snapshot.providerStatus, "authorized");
  assert.equal(snapshot.payment?.status, "approved");
  assert.equal(snapshot.payment?.paidUntil?.getTime(), nextCharge);
  assert.equal(snapshot.email, "tutor@example.com");
});

test("extrai a oferta e o preço observado em centavos apenas para BRL", () => {
  const base = approvedNotice();
  for (const currency of ["BRL", "USD"]) {
    const notice = approvedNotice({
      purchase: {
        ...base.data.purchase as object,
        offer: { code: "familia-anual" },
        price: { value: 197.19, currency_value: currency },
      },
    });
    const snapshot = hotmartBillingSnapshot(notice);
    assert.equal(snapshot?.productId, productId);
    assert.equal(snapshot?.offerCode, "familia-anual");
    assert.equal(snapshot?.offerAmountCents, currency === "BRL" ? 19719 : undefined);
  }
});

test("reembolso revoga o período pago", () => {
  const snapshot = hotmartBillingSnapshot({ ...approvedNotice(), event: "PURCHASE_REFUNDED" }, productId);
  assert.ok(snapshot);
  assert.equal(snapshot.payment?.status, "refunded");
  assert.equal(snapshot.payment?.paidUntil, null);
});

test("chargeback revoga o período pago", () => {
  const snapshot = hotmartBillingSnapshot({ ...approvedNotice(), event: "PURCHASE_CHARGEBACK" }, productId);
  assert.equal(snapshot?.payment?.status, "charged_back");
});

test("cancelamento mantém o vínculo e o período já pago", () => {
  const notice = hotmartNotice.parse({
    id: "event-2",
    version: "2.0.0",
    event: "SUBSCRIPTION_CANCELLATION",
    creation_date: orderDate + 5 * day,
    data: {
      product: { id: Number(productId) },
      subscriber: { code: "SUB-1", email: "tutor@example.com" },
      cancellation_date: orderDate + 5 * day,
    },
  });
  const snapshot = hotmartBillingSnapshot(notice, productId);
  assert.ok(snapshot);
  assert.equal(snapshot.providerStatus, "cancelled");
  assert.equal(snapshot.payment, null);
});

test("ignora eventos de outro produto", () => {
  const other = approvedNotice({ product: { id: 999 } });
  assert.equal(hotmartBillingSnapshot(other, productId), null);
});

test("ignora compra avulsa sem assinatura", () => {
  const notice = approvedNotice({ subscription: undefined });
  assert.equal(hotmartBillingSnapshot(notice, productId), null);
});

test("ignora compra de valor zero sem trial habilitado", () => {
  const notice = approvedNotice({
    purchase: {
      transaction: "PAY-0",
      order_date: orderDate,
      approved_date: orderDate,
      date_next_charge: nextCharge,
      price: { value: 0 },
    },
  });
  assert.equal(hotmartBillingSnapshot(notice, productId), null);

  const previous = process.env.HOTMART_ALLOW_TRIAL;
  process.env.HOTMART_ALLOW_TRIAL = "true";
  try {
    assert.ok(hotmartBillingSnapshot(notice, productId));
  } finally {
    if (previous === undefined) delete process.env.HOTMART_ALLOW_TRIAL;
    else process.env.HOTMART_ALLOW_TRIAL = previous;
  }
});

test("exige próxima cobrança posterior à compra na aprovação", () => {
  const notice = approvedNotice({
    purchase: {
      transaction: "PAY-2",
      order_date: orderDate,
      approved_date: orderDate,
      date_next_charge: orderDate,
      price: { value: 29.9 },
    },
  });
  assert.throws(() => hotmartBillingSnapshot(notice, productId), /próxima cobrança/);
});
