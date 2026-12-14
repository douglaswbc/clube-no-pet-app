import assert from "node:assert/strict";
import test from "node:test";
import { formatPetId, petRecoveryPath, recoveryDialNumber } from "./pet-recovery";
import { createPetSchema, emergencyPhoneSchema, phoneDigits } from "./pet-form";

test("identificador público mostra apenas os últimos caracteres", () => {
  assert.equal(formatPetId("cmxg8ffmf0000w80qc700ari9"), "00ARI9");
  assert.equal(petRecoveryPath("abc-123"), "/encontrado/abc-123");
});

test("telefone de emergência é normalizado para discagem", () => {
  assert.equal(recoveryDialNumber("(11) 99999-9999"), "+5511999999999");
  assert.equal(recoveryDialNumber("+55 11 99999-9999"), "+5511999999999");
  assert.equal(recoveryDialNumber(""), "");
  assert.equal(recoveryDialNumber("123"), "");
});

test("telefone aceita formatos brasileiros e rejeita letras", () => {
  assert.equal(emergencyPhoneSchema.parse("(11) 99999-9999"), "11999999999");
  assert.equal(phoneDigits("+55 (11) 3333-4444"), "551133334444");
  assert.equal(emergencyPhoneSchema.safeParse("telefone").success, false);
  assert.equal(emergencyPhoneSchema.safeParse("1".repeat(14)).success, false);
});

test("pet exige nome e espécie válida", () => {
  assert.equal(createPetSchema.safeParse({ name: "" }).success, false);
  assert.equal(createPetSchema.safeParse({ name: "Nina", species: "Coelho" }).success, false);
  assert.equal(createPetSchema.safeParse({ name: "Nina" }).success, true);
});

test("foto do pet aceita apenas data URL de imagem suportada", () => {
  const base = { name: "Nina", species: "Gato" as const };
  for (const image of [
    "data:image/jpeg;base64,/9j/AA==",
    "data:image/png;base64,iVBORw0KGgo=",
    "data:image/webp;base64,UklGRg==",
  ]) {
    assert.equal(createPetSchema.safeParse({ ...base, photoUrl: image }).success, true);
  }
  for (const image of [
    "https://exemplo.test/foto.jpg",
    "data:image/gif;base64,R0lGOD",
    "data:image/svg+xml;base64,PHN2Zz4=",
    "javascript:alert(1)",
  ]) {
    assert.equal(createPetSchema.safeParse({ ...base, photoUrl: image }).success, false);
  }
});
