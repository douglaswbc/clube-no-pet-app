import assert from "node:assert/strict";
import test from "node:test";
import { hasAttribution, normalizeAttribution } from "./attribution";

test("normaliza parâmetros de campanha e remove caracteres de controle", () => {
  const result = normalizeAttribution({
    utmSource: "  Instagram\u0000 ",
    utmMedium: "social",
    utmCampaign: "lancamento-dezembro",
  });
  assert.equal(result.utmSource, "Instagram");
  assert.equal(result.utmMedium, "social");
  assert.equal(result.utmCampaign, "lancamento-dezembro");
  assert.equal(result.utmTerm, "");
});

test("descarta valores que pareçam e-mail, telefone ou documento", () => {
  const result = normalizeAttribution({
    utmSource: "ana@exemplo.com",
    utmMedium: "+55 (11) 99999-9999",
    utmCampaign: "123.456.789-00",
    utmContent: "qr-code",
  });
  assert.equal(result.utmSource, "");
  assert.equal(result.utmMedium, "");
  assert.equal(result.utmCampaign, "");
  assert.equal(result.utmContent, "qr-code");
});

test("limita o tamanho de cada parâmetro", () => {
  const result = normalizeAttribution({ utmSource: "a".repeat(200), utmCampaign: "b".repeat(300) });
  assert.equal(result.utmSource.length, 80);
  assert.equal(result.utmCampaign.length, 120);
});

test("código de indicação é normalizado e restrito a letras, números e hífen", () => {
  const result = normalizeAttribution({ referralCode: " cnp-1234<script> " });
  assert.equal(result.referralCode, "CNP-1234SCRIPT");
});

test("valores não textuais são ignorados", () => {
  const result = normalizeAttribution({ utmSource: 123, utmMedium: null, utmCampaign: { x: 1 } });
  assert.equal(hasAttribution(result), false);
});

test("identifica presença de atribuição em qualquer campo", () => {
  assert.equal(hasAttribution(normalizeAttribution({})), false);
  assert.equal(hasAttribution(normalizeAttribution({ utmTerm: "busca" })), true);
  assert.equal(hasAttribution(normalizeAttribution({ referralCode: "CNP-1" })), true);
});
