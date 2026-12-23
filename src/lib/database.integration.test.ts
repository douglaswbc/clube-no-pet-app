import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { after, before, test } from "node:test";
import { setupTestDatabase } from "./test-support/test-database";

// Precisa rodar antes de importar qualquer módulo que leia DATABASE_URL.
const database = setupTestDatabase();

/* eslint-disable @typescript-eslint/no-explicit-any */
let prisma: any;
let persistentRateLimit: any;
let resetPersistentRateLimit: any;
let activateTagForUser: any;
let redeemBenefitForUser: any;
let getUserEntitlements: any;
let pruneExpiredData: any;
let hashActivationCode: any;

before(async () => {
  prisma = (await import("./prisma")).prisma;
  ({ persistentRateLimit, resetPersistentRateLimit } = await import("./rate-limit"));
  ({ activateTagForUser } = await import("./tag-activation"));
  ({ redeemBenefitForUser } = await import("./benefit-redemption"));
  ({ getUserEntitlements } = await import("./entitlements"));
  ({ pruneExpiredData } = await import("./prune-data"));
  ({ hashActivationCode } = await import("./tags"));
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

async function createUser(options: { legacyMember?: boolean } = {}) {
  const id = unique("user");
  return prisma.user.create({
    data: {
      email: `${id}@exemplo.test`,
      nome: "Titular de teste",
      accessCode: "codigo",
      legacyMember: options.legacyMember ?? false,
    },
  });
}

async function createPet(userId: string, name = "Nina") {
  return prisma.pet.create({ data: { userId, name, species: "Gato" } });
}

test("limite persistente grava apenas o hash da chave e reinicia após reset", async () => {
  const rawKey = unique("login:email:teste");
  for (let attempt = 0; attempt < 3; attempt += 1) {
    assert.equal((await persistentRateLimit(rawKey, 3, 60_000)).allowed, true);
  }
  const blocked = await persistentRateLimit(rawKey, 3, 60_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfter > 0);

  const key = createHash("sha256").update(rawKey).digest("hex");
  const row = await prisma.rateLimitBucket.findUnique({ where: { key } });
  assert.ok(row);
  assert.equal(row.count, 3);
  assert.equal(JSON.stringify(row).includes(rawKey), false);

  await resetPersistentRateLimit(rawKey);
  assert.equal((await persistentRateLimit(rawKey, 3, 60_000)).allowed, true);
});

test("exclusão da conta remove dados pessoais mas preserva cobrança", async () => {
  const user = await createUser();
  const pet = await createPet(user.id);
  await prisma.petTutor.create({
    data: { petId: pet.id, userId: user.id, name: "Ana", phone: "11999999999", isPrimary: true },
  });
  await prisma.userSession.create({
    data: { userId: user.id, expiresAt: new Date(Date.now() + 86_400_000) },
  });
  await prisma.notificationPreference.create({
    data: { userId: user.id, category: "saude", channel: "inapp" },
  });
  await prisma.notification.create({
    data: { userId: user.id, category: "saude", title: "Vacina próxima" },
  });
  const billing = await prisma.billingSubscription.create({
    data: {
      id: unique("sub"),
      provider: "mercadopago",
      email: user.email,
      status: "active",
      providerStatus: "ACTIVE",
      providerUpdatedAt: new Date(),
      eventAt: new Date(),
      paidUntil: new Date(Date.now() + 86_400_000),
    },
  });

  await prisma.user.delete({ where: { id: user.id } });

  assert.equal(await prisma.pet.count({ where: { id: pet.id } }), 0);
  assert.equal(await prisma.petTutor.count({ where: { petId: pet.id } }), 0);
  assert.equal(await prisma.userSession.count({ where: { userId: user.id } }), 0);
  assert.equal(await prisma.notificationPreference.count({ where: { userId: user.id } }), 0);
  assert.equal(await prisma.notification.count({ where: { userId: user.id } }), 0);
  assert.ok(await prisma.billingSubscription.findUnique({ where: { id: billing.id } }));
});

test("exclusão do titular preserva a tag física e anula os vínculos", async () => {
  const user = await createUser();
  const pet = await createPet(user.id);
  const tag = await prisma.tag.create({
    data: {
      publicToken: unique("token").padEnd(24, "0"),
      activationCodeHash: unique("hash"),
      ownerUserId: user.id,
      petId: pet.id,
      status: "linked",
    },
  });

  await prisma.user.delete({ where: { id: user.id } });

  const kept = await prisma.tag.findUnique({ where: { id: tag.id } });
  assert.ok(kept);
  assert.equal(kept.ownerUserId, null);
  assert.equal(kept.petId, null);
});

test("direitos do plano seguem assinatura, concessão e expiração sem apagar pets", async () => {
  const freePlan = await prisma.plan.create({
    data: {
      slug: unique("essencial"),
      name: "Essencial de teste",
      isDefault: true,
      petLimit: 1,
      status: "active",
      features: { create: [{ featureKey: "pet.documents", enabled: false }] },
    },
  });
  const plusPlan = await prisma.plan.create({
    data: {
      slug: unique("plus"),
      name: "Plus de teste",
      petLimit: 3,
      status: "active",
      features: { create: [{ featureKey: "pet.documents", enabled: true, limitValue: 10 }] },
    },
  });
  const user = await createUser();
  for (let index = 0; index < 3; index += 1) await createPet(user.id, `Pet ${index}`);

  const subscription = await prisma.billingSubscription.create({
    data: {
      id: unique("sub"),
      provider: "mercadopago",
      email: user.email,
      status: "active",
      providerStatus: "ACTIVE",
      providerUpdatedAt: new Date(),
      eventAt: new Date(),
      paidUntil: new Date(Date.now() + 86_400_000),
      planId: plusPlan.id,
    },
  });

  const active = await getUserEntitlements(user);
  assert.equal(active.plan.id, plusPlan.id);
  assert.equal(active.source, "subscription");
  assert.equal(active.features["pet.documents"].enabled, true);
  assert.equal(active.petLimit, 3);
  assert.equal(active.canCreatePet, false);

  await prisma.billingSubscription.update({
    where: { id: subscription.id },
    data: { paidUntil: new Date(Date.now() - 86_400_000) },
  });
  const expired = await getUserEntitlements(user);
  assert.equal(expired.plan.id, freePlan.id);
  assert.equal(expired.source, "free");
  assert.equal(expired.petCount, 3);
  assert.equal(expired.petLimit, 1);
  assert.equal(expired.canCreatePet, false);
  assert.equal(await prisma.pet.count({ where: { userId: user.id } }), 3);

  const grant = await prisma.planGrant.create({
    data: { userId: user.id, planId: plusPlan.id, expiresAt: new Date(Date.now() + 86_400_000), reason: "teste" },
  });
  const granted = await getUserEntitlements(user);
  assert.equal(granted.plan.id, plusPlan.id);
  assert.equal(granted.source, "grant");

  await prisma.planGrant.update({ where: { id: grant.id }, data: { revokedAt: new Date() } });
  assert.equal((await getUserEntitlements(user)).source, "free");
});

test("ativação de tag é atômica e respeita titularidade do pet", async () => {
  const code = "ABCDE-23456";
  const [userA, userB] = await Promise.all([createUser(), createUser()]);
  const [petA, petB] = await Promise.all([createPet(userA.id), createPet(userB.id)]);
  const tag = await prisma.tag.create({
    data: { publicToken: unique("token").padEnd(24, "0"), activationCodeHash: hashActivationCode(code), status: "available" },
  });

  const [resultA, resultB] = await Promise.all([
    activateTagForUser(userA.id, { code, petId: petA.id }),
    activateTagForUser(userB.id, { code, petId: petB.id }),
  ]);
  const successes = [resultA, resultB].filter((result) => "tag" in result);
  const failures = [resultA, resultB].filter((result) => "error" in result);
  assert.equal(successes.length, 1);
  assert.equal(failures.length, 1);
  assert.equal(failures[0].status, 409);

  const stored = await prisma.tag.findUnique({ where: { id: tag.id } });
  assert.equal(stored.status, "linked");
  assert.ok([userA.id, userB.id].includes(stored.ownerUserId));

  assert.equal((await activateTagForUser(userA.id, { code: "ZZZZZ-99999", petId: petA.id })).status, 404);
  const otherPet = await createPet(userB.id);
  assert.equal((await activateTagForUser(userA.id, { code, petId: otherPet.id })).status, 404);
});

test("resgate de benefício respeita plano, vigência, estoque e limite por usuário", async () => {
  const partner = await prisma.partner.create({
    data: { slug: unique("parceiro"), name: "Parceiro de teste", referralCode: unique("ref"), status: "active" },
  });
  const benefit = await prisma.benefit.create({
    data: {
      partnerId: partner.id,
      title: "Banho com desconto",
      status: "active",
      eligiblePlans: "all",
      limitPerUser: 1,
      quantityTotal: 2,
    },
  });
  const [userA, userB, userC] = await Promise.all([createUser(), createUser(), createUser()]);

  assert.ok("redemption" in (await redeemBenefitForUser(userA.id, benefit.id, "")));
  assert.equal((await redeemBenefitForUser(userA.id, benefit.id, "")).status, 409);
  assert.ok("redemption" in (await redeemBenefitForUser(userB.id, benefit.id, "")));
  assert.equal((await redeemBenefitForUser(userC.id, benefit.id, "")).status, 409);

  const restricted = await prisma.benefit.create({
    data: { partnerId: partner.id, title: "Só Plus", status: "active", eligiblePlans: "plus", limitPerUser: 2 },
  });
  assert.equal((await redeemBenefitForUser(userA.id, restricted.id, "")).status, 403);
  assert.equal((await redeemBenefitForUser(userA.id, restricted.id, "essencial")).status, 403);
  assert.ok("redemption" in (await redeemBenefitForUser(userA.id, restricted.id, "plus")));

  const expired = await prisma.benefit.create({
    data: { partnerId: partner.id, title: "Expirado", status: "active", endsAt: new Date(Date.now() - 1000) },
  });
  assert.equal((await redeemBenefitForUser(userA.id, expired.id, "")).status, 409);

  const draft = await prisma.benefit.create({ data: { partnerId: partner.id, title: "Rascunho", status: "draft" } });
  assert.equal((await redeemBenefitForUser(userA.id, draft.id, "")).status, 404);
});

test("expurgo remove registros vencidos e mantém os recentes", async () => {
  const user = await createUser();
  const old = new Date(Date.now() - 400 * 86_400_000);
  const recent = new Date();

  const oldSession = await prisma.userSession.create({
    data: { userId: user.id, expiresAt: old },
  });
  const recentSession = await prisma.userSession.create({
    data: { userId: user.id, expiresAt: new Date(Date.now() + 86_400_000) },
  });
  const oldNotification = await prisma.notification.create({
    data: { userId: user.id, category: "saude", title: "Antiga", createdAt: old },
  });
  const recentNotification = await prisma.notification.create({
    data: { userId: user.id, category: "saude", title: "Recente", createdAt: recent },
  });
  const oldLog = await prisma.notificationLog.create({
    data: { userId: user.id, channel: "inapp", category: "saude", createdAt: old },
  });
  const expiredBucket = await prisma.rateLimitBucket.create({
    data: { key: unique("bucket"), count: 1, resetAt: old },
  });

  const result = await pruneExpiredData();

  assert.ok(result.sessions >= 1);
  assert.ok(result.notifications >= 1);
  assert.ok(result.notificationLogs >= 1);
  assert.ok(result.rateLimits >= 1);
  assert.equal(await prisma.userSession.count({ where: { id: oldSession.id } }), 0);
  assert.equal(await prisma.userSession.count({ where: { id: recentSession.id } }), 1);
  assert.equal(await prisma.notification.count({ where: { id: oldNotification.id } }), 0);
  assert.equal(await prisma.notification.count({ where: { id: recentNotification.id } }), 1);
  assert.equal(await prisma.notificationLog.count({ where: { id: oldLog.id } }), 0);
  assert.equal(await prisma.rateLimitBucket.count({ where: { key: expiredBucket.key } }), 0);
});
