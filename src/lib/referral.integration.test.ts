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
let reverseReferralForPayment: any;

before(async () => {
  prisma = (await import("./prisma")).prisma;
  ({ getOrCreateReferralCode, getReferralSummary, qualifyReferralForIntent, reverseReferralForPayment } = await import("./referral"));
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

test("o código é único por usuário e reaproveitado", async () => {
  const user = await createUser();
  const first = await getOrCreateReferralCode(user.id);
  const second = await getOrCreateReferralCode(user.id);
  assert.equal(first.id, second.id);
  assert.equal(first.code, second.code);
});
