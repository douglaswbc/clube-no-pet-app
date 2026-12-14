import assert from "node:assert/strict";
import test from "node:test";
import { canAdmin } from "./admin-permissions";
import { toCsv } from "./csv";
import { adminTotpCounter, encryptAdminSecret, decryptAdminSecret, newAdminRecoveryCodes, adminTokenHash } from "./admin-mfa";

test("perfis negam ações fora da competência e papéis desconhecidos",()=>{
  assert.equal(canAdmin("support","users.read"),true);
  assert.equal(canAdmin("support","users.write"),false);
  assert.equal(canAdmin("operations","plans.write"),false);
  assert.equal(canAdmin("finance","billing.write"),true);
  assert.equal(canAdmin("finance","security.write"),false);
  assert.equal(canAdmin("marketing","metrics.read"),true);
  assert.equal(canAdmin("marketing","users.read"),false);
  assert.equal(canAdmin("superadmin","security.write"),true);
  assert.equal(canAdmin("__proto__","security.write"),false);
});
test("TOTP respeita vetor RFC, janela e contador contra repetição",()=>{
  const secret="GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  assert.equal(adminTotpCounter(secret,"287082",-1,59_000),1);
  assert.equal(adminTotpCounter(secret,"287082",1,59_000),null);
  assert.equal(adminTotpCounter(secret,"287082",-1,150_000),null);
  assert.equal(adminTotpCounter(secret,"invalid",-1,59_000),null);
});
test("segredo TOTP é cifrado e alterações na cifra são rejeitadas",()=>{
  const previous=process.env.ADMIN_SESSION_SECRET;
  process.env.ADMIN_SESSION_SECRET="synthetic-security-test-key-at-least-32";
  try {
    const encrypted=encryptAdminSecret("synthetic-factor");
    assert.ok(!encrypted.includes("synthetic-factor"));
    assert.equal(decryptAdminSecret(encrypted),"synthetic-factor");
    const parts=encrypted.split(".");parts[3]=Buffer.from("corrupted").toString("base64url");
    assert.throws(()=>decryptAdminSecret(parts.join(".")));
    process.env.ADMIN_SESSION_SECRET="another-synthetic-test-key-at-least-32";
    assert.throws(()=>decryptAdminSecret(encrypted));
  } finally {if(previous===undefined)delete process.env.ADMIN_SESSION_SECRET;else process.env.ADMIN_SESSION_SECRET=previous;}
});
test("recuperação gera dez códigos distintos com representação hash",()=>{
  const codes=newAdminRecoveryCodes();
  assert.equal(new Set(codes).size,10);
  for(const code of codes){assert.match(code,/^[a-f0-9]{6}(-[a-f0-9]{6}){3}$/);assert.equal(adminTokenHash(code).length,64);assert.notEqual(adminTokenHash(code),code);}
});
test("CSV neutraliza fórmulas em texto e preserva números",()=>{
  const csv=toCsv([["=HYPERLINK(\"https://example.test\")"," @SUM(1)",-10,"Nome normal"]]);
  assert.ok(csv.startsWith('"\'=HYPERLINK('));
  assert.ok(csv.includes('"\' @SUM(1)"'));
  assert.ok(csv.includes('"-10","Nome normal"'));
});
