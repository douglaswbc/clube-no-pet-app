import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { setupTestDatabase } from "./test-support/test-database";

// Precisa rodar antes de importar qualquer módulo que leia DATABASE_URL.
const database = setupTestDatabase();

/* eslint-disable @typescript-eslint/no-explicit-any */
let prisma: any;
let getOrCreateReferralCode: any;
let getReferralSummary: any;
let qualifyReferralForIntent: any;
let recordPendingReferral: any;
let reverseReferralForPayment: any;
let linkReferralCode: any;
let getLinkedReferral: any;
let qualifyPartnerCommissionForIntent: any;
let reversePartnerCommissionForPayment: any;

before(async () => {
  prisma = (await import("./prisma")).prisma;
  ({ getOrCreateReferralCode, getReferralSummary, qualifyReferralForIntent, recordPendingReferral, reverseReferralForPayment } = await import("./referral"));
  ({ linkReferralCode, getLinkedReferral, qualifyPartnerCommissionForIntent, reversePartnerCommissionForPayment } = await import("./referral-link"));
});

after(async () => {
  if (prisma) await prisma.$disconnect();
  database.cleanup();
});

let sequence = 0;
function unique(prefix: string) {
  sequence += 1;
  return `${prefix}-${Date.now()}-${sequence}`;
}

async function createUser() {
  const id = unique("user");
  return prisma.user.create({
    data: { email: `${id}@exemplo.test`, nome: "Titular de teste", accessCode: "codigo", legacyMember: false },
  });
}

async function createPlan() {
  return prisma.plan.create({ data: { slug: unique("plano"), name: "Proteção Plus" } });
}

async function createPartner() {
  const suffix = unique("P").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return prisma.partner.create({
    data: { slug: unique("parceiro"), name: "Parceiro de teste", referralCode: `CNP-${suffix}`, status: "active" },
  });
}

async function createIntent(userId: string, planId: string, referralCode: string) {
  return prisma.billingIntent.create({ data: { userId, planId, referralCode } });
}

test("recompensa indicador e indicado após o pagamento e revoga no estorno", async () => {
  const referrer = await createUser();
  const referred = await createUser();
  const plan = await createPlan();
  const referralCode = await getOrCreateReferralCode(referrer.id);
  assert.match(referralCode.code, /^NP-[A-Z2-9]{6}$/);

  const intent = await createIntent(referred.id, plan.id, referralCode.code);
  const referral = await qualifyReferralForIntent(intent.id, "pay-1");
  assert.ok(referral);
  assert.equal(referral.status, "rewarded");

  const grants = await prisma.planGrant.findMany({ where: { planId: plan.id }, orderBy: { userId: "asc" } });
  assert.equal(grants.length, 2);
  assert.deepEqual(new Set(grants.map((grant: any) => grant.userId)), new Set([referrer.id, referred.id]));
  assert.equal(grants.every((grant: any) => grant.reason.includes(referralCode.code)), true);
  assert.equal(grants.every((grant: any) => grant.expiresAt > new Date()), true);

  // Idempotente: repetir não cria novas concessões.
  assert.equal(await qualifyReferralForIntent(intent.id, "pay-1"), null);
  assert.equal(await prisma.planGrant.count({ where: { planId: plan.id } }), 2);

  const summary = await getReferralSummary(referrer.id);
  assert.equal(summary.rewarded, 1);

  assert.ok(await reverseReferralForPayment("pay-1"));
  const stored = await prisma.referral.findUnique({ where: { id: referral.id } });
  assert.equal(stored.status, "reversed");
  assert.ok(stored.reversedAt);
  const revokedGrants = await prisma.planGrant.findMany({ where: { planId: plan.id } });
  assert.equal(revokedGrants.every((grant: any) => grant.revokedAt !== null), true);
  const rewards = await prisma.referralReward.findMany({ where: { referralId: referral.id } });
  assert.equal(rewards.every((reward: any) => reward.revokedAt !== null), true);
});

test("recusa autoindicação e indicação sem código", async () => {
  const user = await createUser();
  const plan = await createPlan();
  const ownCode = await getOrCreateReferralCode(user.id);

  const selfIntent = await createIntent(user.id, plan.id, ownCode.code);
  assert.equal(await qualifyReferralForIntent(selfIntent.id, "pay-2"), null);

  const noCodeIntent = await createIntent(user.id, plan.id, "");
  assert.equal(await qualifyReferralForIntent(noCodeIntent.id, "pay-3"), null);
  assert.equal(await prisma.planGrant.count({ where: { planId: plan.id } }), 0);
});

test("cadastro pela URL compartilhada cria indicação pendente qualificada no pagamento", async () => {
  const referrer = await createUser();
  const referred = await createUser();
  const plan = await createPlan();
  const referralCode = await getOrCreateReferralCode(referrer.id);

  const summary = await getReferralSummary(referrer.id);
  assert.equal(summary.sharePath, `/cadastro?ref=${referralCode.code}`);

  const pending = await recordPendingReferral(referred.id, referralCode.code.toLowerCase());
  assert.ok(pending);
  const again = await recordPendingReferral(referred.id, referralCode.code);
  assert.equal(again.id, pending.id);
  assert.equal(await recordPendingReferral(referrer.id, referralCode.code), null);

  const pendingSummary = await getReferralSummary(referrer.id);
  assert.equal(pendingSummary.pending, 1);

  const intent = await createIntent(referred.id, plan.id, referralCode.code);
  const referral = await qualifyReferralForIntent(intent.id, "pay-link-1");
  assert.ok(referral);
  assert.equal(referral.id, pending.id);
  assert.equal(referral.status, "rewarded");
  assert.equal(referral.intentId, intent.id);
  assert.equal(await prisma.planGrant.count({ where: { planId: plan.id } }), 2);
});

test("código de parceiro vincula de forma permanente e gera comissão na primeira cobrança", async () => {
  const partner = await createPartner();
  const referred = await createUser();
  const plan = await createPlan();

  const linked = await linkReferralCode({ userId: referred.id, code: partner.referralCode.toLowerCase() });
  assert.equal(linked.kind, "partner");
  assert.equal(linked.code, partner.referralCode);
  assert.equal(linked.locked, true);
  assert.equal((await getLinkedReferral(referred.id))?.code, partner.referralCode);

  await assert.rejects(
    linkReferralCode({ userId: referred.id, code: "NP-XXXXXX" }),
    (error: any) => error?.field === "already_linked",
  );
  // Mesmo código é idempotente.
  assert.equal((await linkReferralCode({ userId: referred.id, code: partner.referralCode })).code, partner.referralCode);

  const intent = await createIntent(referred.id, plan.id, partner.referralCode);
  const commission = await qualifyPartnerCommissionForIntent(intent.id, "pay-partner-1", 10000);
  assert.ok(commission);
  const stored = await prisma.partnerCommission.findUnique({ where: { id: commission.id } });
  assert.equal(stored.status, "pending");
  assert.equal(stored.percent, 50);
  assert.equal(stored.amountCents, 5000);
  // Idempotente por pagamento.
  assert.equal(await qualifyPartnerCommissionForIntent(intent.id, "pay-partner-1", 10000), null);

  assert.equal(await reversePartnerCommissionForPayment("pay-partner-1"), true);
  assert.equal((await prisma.partnerCommission.findUnique({ where: { id: commission.id } })).status, "reversed");
});

test("vínculo manual de tutor trava e impede troca posterior", async () => {
  const referrer = await createUser();
  const referred = await createUser();
  const referralCode = await getOrCreateReferralCode(referrer.id);
  const partner = await createPartner();

  const linked = await linkReferralCode({ userId: referred.id, code: referralCode.code });
  assert.equal(linked.kind, "tutor");
  assert.equal(linked.status, "pending");

  await assert.rejects(
    linkReferralCode({ userId: referred.id, code: partner.referralCode }),
    (error: any) => error?.field === "already_linked",
  );
  await assert.rejects(
    linkReferralCode({ userId: referrer.id, code: referralCode.code }),
    (error: any) => error?.field === "self_referral",
  );
});

test("o código é único por usuário e reaproveitado", async () => {
  const user = await createUser();
  const first = await getOrCreateReferralCode(user.id);
  const second = await getOrCreateReferralCode(user.id);
  assert.equal(first.id, second.id);
  assert.equal(first.code, second.code);
});
