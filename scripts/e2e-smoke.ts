import { execSync, spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";

/**
 * Teste end-to-end por HTTP contra o build de produção.
 *
 * Uso: npm run build && npm run test:e2e
 *
 * O script cria um banco SQLite temporário, sobe `next start` em uma porta
 * livre, exercita os fluxos críticos (login, pets, QR/NFC, CSRF, exportação,
 * cron e logout) e nunca toca no banco de desenvolvimento. Requer o build
 * pronto em `.next`.
 */

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

async function waitForServer(base: string, child: ChildProcess, logs: () => string) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (child.exitCode !== null) throw new Error("O servidor encerrou antes de responder.\n" + logs());
    try {
      const response = await fetch(base + "/api/health", { signal: AbortSignal.timeout(2000) });
      if (response.ok) return;
    } catch {
      // Ainda iniciando.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("Tempo esgotado esperando o servidor.\n" + logs());
}

function sessionCookie(response: Response) {
  const cookies = response.headers.getSetCookie();
  assert.ok(cookies.length > 0, "A resposta deveria definir o cookie de sessão.");
  return cookies.map((cookie) => cookie.split(";")[0]).join("; ");
}

async function expectStatus(response: Response, expected: number) {
  if (response.status !== expected) {
    throw new Error(`Esperado HTTP ${expected}, recebido ${response.status}: ${await response.text()}`);
  }
  return response;
}

async function main() {
  if (!existsSync(path.join(process.cwd(), ".next", "BUILD_ID"))) {
    throw new Error("Execute `npm run build` antes do teste end-to-end.");
  }

  const directory = mkdtempSync(path.join(os.tmpdir(), "clube-no-pet-e2e-"));
  const databaseUrl = "file:" + path.join(directory, "e2e.db").replace(/\\/g, "/");
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DATABASE_URL: databaseUrl,
    VACCINATION_UPLOAD_DIR: path.join(directory, "uploads"),
    CRON_SECRET: "e2e-cron-secret-com-tamanho-suficiente",
    FREEMIUM_PREVIEW_ENABLED: "true",
    NODE_ENV: "production",
  };

  execSync("npx prisma db push", { cwd: process.cwd(), env, stdio: "pipe" });
  process.env.DATABASE_URL = databaseUrl;
  process.env.VACCINATION_UPLOAD_DIR = env.VACCINATION_UPLOAD_DIR;

  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const nextBin = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
  const server = spawn(process.execPath, [nextBin, "start", "-H", "127.0.0.1", "-p", String(port)], {
    cwd: process.cwd(),
    env,
    stdio: ["ignore", "pipe", "pipe"] as const,
  });
  let output = "";
  server.stdout?.on("data", (chunk) => { output += String(chunk); });
  server.stderr?.on("data", (chunk) => { output += String(chunk); });

  const { prisma } = await import("../src/lib/prisma");
  const { hashPassword } = await import("../src/lib/password");
  const { createTagPublicToken } = await import("../src/lib/tags");

  try {
    await waitForServer(base, server, () => output);

    const email = "e2e@exemplo.test";
    const user = await prisma.user.create({
      data: {
        email,
        nome: "Titular E2E",
        accessCode: "",
        passwordHash: await hashPassword("Senha-forte-e2e-123"),
        emailVerifiedAt: new Date(),
        legacyMember: false,
      },
    });

    const health = await fetch(base + "/api/health");
    assert.equal(health.status, 200);
    const healthBody = await health.json();
    assert.equal(healthBody.database, "ok");
    assert.equal(JSON.stringify(healthBody).includes("accounts"), false);

    assert.equal((await fetch(base + "/api/pets")).status, 401);

    const login = await fetch(base + "/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: base },
      body: JSON.stringify({ email, password: "Senha-forte-e2e-123" }),
    });
    assert.equal(login.status, 200);
    const cookie = sessionCookie(login);
    const authenticated = { Cookie: cookie, Origin: base };

    const emptyPets = await fetch(base + "/api/pets", { headers: authenticated });
    assert.equal(emptyPets.status, 200);
    assert.deepEqual((await emptyPets.json()).pets, []);

    // Checkout do Mercado Pago: exige sessão e responde 503 sem o provedor configurado.
    const checkoutBody = JSON.stringify({ planId: "default-protecao-plus", interval: "month" });
    const checkoutUnauthenticated = await fetch(base + "/api/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: base },
      body: checkoutBody,
    });
    assert.equal(checkoutUnauthenticated.status, 401);
    const checkoutWithoutProvider = await fetch(base + "/api/billing/checkout", {
      method: "POST",
      headers: { ...authenticated, "Content-Type": "application/json" },
      body: checkoutBody,
    });
    assert.equal(checkoutWithoutProvider.status, 503);

    const accountResponse = await fetch(base + "/api/account", { headers: authenticated });
    assert.equal(accountResponse.status, 200);
    const accountPlanResponse = await fetch(base + "/api/account/plan", { headers: authenticated });
    assert.equal(accountPlanResponse.status, 200);
    assert.equal((await accountPlanResponse.json()).plan.slug, "essencial");
    assert.equal((await fetch(base + "/api/notification-preferences", { headers: authenticated })).status, 200);
    assert.equal((await fetch(base + "/api/account/whatsapp", { headers: authenticated })).status, 200);

    const referralsResponse = await fetch(base + "/api/referrals", { headers: authenticated });
    assert.equal(referralsResponse.status, 200);
    assert.equal((await referralsResponse.json()).linked, null);
    const badLink = await fetch(base + "/api/account/referral-link", {
      method: "POST",
      headers: { ...authenticated, "Content-Type": "application/json" },
      body: JSON.stringify({ code: "NP-INVALIDO" }),
    });
    assert.equal(badLink.status, 400);
    const affiliatesPage = await fetch(base + "/afiliados", { headers: { Cookie: cookie } });
    assert.equal(affiliatesPage.status, 200);
    assert.match(await affiliatesPage.text(), /Seu link de indicação/);
    assert.equal((await fetch(base + "/api/admin/affiliates", { headers: authenticated })).status, 403);

    const planChangeBody = JSON.stringify({ targetPlanId: "default-protecao-plus" });
    const planChangeUnauthenticated = await fetch(base + "/api/account/plan-change", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: base },
      body: planChangeBody,
    });
    assert.equal(planChangeUnauthenticated.status, 401);
    const planChangeWithoutSubscription = await fetch(base + "/api/account/plan-change", {
      method: "POST",
      headers: { ...authenticated, "Content-Type": "application/json" },
      body: planChangeBody,
    });
    assert.equal(planChangeWithoutSubscription.status, 409);

    const created = await fetch(base + "/api/pets", {
      method: "POST",
      headers: { ...authenticated, "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Nina", species: "Gato" }),
    });
    await expectStatus(created, 201);
    const pet = (await created.json()).pet;
    assert.ok(pet.id);

    const recovery = await fetch(base + `/api/pets/${pet.id}/recovery`, {
      method: "PUT",
      headers: { ...authenticated, "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: true, shareAddress: false, shareContact: false }),
    });
    await expectStatus(recovery, 200);
    const recoveryToken = (await recovery.json()).pet.recoveryToken;
    assert.ok(recoveryToken);

    const publicPage = await fetch(base + "/encontrado/" + recoveryToken);
    const publicHtml = await publicPage.text();
    assert.equal(publicPage.status, 200);
    assert.match(publicHtml, /Nina/);
    assert.equal(publicHtml.includes(email), false);

    const publicToken = createTagPublicToken();
    await prisma.tag.create({
      data: {
        publicToken,
        activationCodeHash: "e2e-activation-hash",
        status: "linked",
        ownerUserId: user.id,
        petId: pet.id,
        linkedAt: new Date(),
        activatedAt: new Date(),
      },
    });
    const tagResponse = await fetch(base + "/tag/" + publicToken, { redirect: "manual" });
    assert.equal(tagResponse.status, 307);
    assert.match(tagResponse.headers.get("location") ?? "", new RegExp("/encontrado/" + recoveryToken));

    const partnerRedirect = await fetch(base + "/parceiro", { redirect: "manual" });
    assert.equal(partnerRedirect.status, 307);
    assert.equal(partnerRedirect.headers.get("location"), "/afiliados");
    const missingPage = await fetch(base + "/encontrado/token-invalido");
    assert.equal(missingPage.status, 404);
    assert.match(await missingPage.text(), /Página não encontrada/);

    const crossOrigin = await fetch(base + "/api/checklist", {
      method: "POST",
      headers: { ...authenticated, "Content-Type": "application/json", Origin: "https://origem-invalida.test" },
      body: JSON.stringify({ itemKey: "e2e", completed: true }),
    });
    assert.equal(crossOrigin.status, 403);

    const exported = await fetch(base + "/api/account/export", { headers: authenticated });
    assert.equal(exported.status, 200);
    assert.match(exported.headers.get("content-type") ?? "", /application\/json/);
    const exportedBody = await exported.json();
    assert.equal(exportedBody.conta.email, email);

    assert.equal((await fetch(base + "/api/cron/prune")).status, 401);
    const cron = await fetch(base + "/api/cron/prune", {
      headers: { Authorization: "Bearer " + env.CRON_SECRET },
    });
    await expectStatus(cron, 200);

    const logout = await fetch(base + "/api/auth/logout", { method: "POST", headers: authenticated });
    assert.equal(logout.status, 200);
    assert.equal((await fetch(base + "/api/pets", { headers: { Cookie: cookie } })).status, 401);

    console.log("E2E aprovado: login, pets, QR/NFC, CSRF, exportação, checkout, cron e logout.");
  } finally {
    await new Promise<void>((resolve) => {
      if (process.platform === "win32" && server.pid) {
        const killer = spawn("taskkill", ["/pid", String(server.pid), "/T", "/F"], { stdio: "ignore" });
        killer.on("exit", () => resolve());
        killer.on("error", () => resolve());
        return;
      }
      server.once("exit", () => resolve());
      server.kill("SIGTERM");
      setTimeout(resolve, 3000);
    });
    await prisma.$disconnect();
    rmSync(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
