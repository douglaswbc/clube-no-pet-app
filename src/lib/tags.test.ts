import test from "node:test";
import assert from "node:assert/strict";
import { canTransitionTagStatus, createActivationCode, createTagPublicToken, hashActivationCode } from "./tags";

test("createTagPublicToken gera token longo e não vazio", () => {
  const token = createTagPublicToken();
  assert.match(token, /^[a-f0-9]{48}$/);
  assert.notEqual(token, createTagPublicToken());
});

test("createActivationCode gera código legível e hash estável", () => {
  const code = createActivationCode();
  assert.match(code, /^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
  assert.equal(hashActivationCode(code), hashActivationCode(code.toLowerCase()));
  assert.notEqual(hashActivationCode(code), hashActivationCode("AAAAA-BBBBB"));
});

test("transição de status de tag respeita ciclo de vida", () => {
  assert.equal(canTransitionTagStatus("generated", "available"), true);
  assert.equal(canTransitionTagStatus("available", "activated"), true);
  assert.equal(canTransitionTagStatus("activated", "linked"), true);
  assert.equal(canTransitionTagStatus("revoked", "available"), false);
  assert.equal(canTransitionTagStatus("linked", "activated"), true);
});
