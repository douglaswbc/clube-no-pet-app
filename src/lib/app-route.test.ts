import assert from "node:assert/strict";
import test from "node:test";
import { buildAppRoute, parseAppRoute, resolveSafeNext } from "./app-route";

test("aliases legados viram a aba canônica", () => {
  assert.equal(parseAppRoute("tab=rg").tab, "pets");
  assert.deepEqual(parseAppRoute("tab=passeio"), { tab: "clube", clubeSection: "passeio" });
  assert.deepEqual(parseAppRoute("tab=petiscos"), { tab: "clube", clubeSection: "petiscos" });
  assert.equal(parseAppRoute("").tab, "inicio");
});

test("section legado é interpretado conforme a aba", () => {
  assert.equal(parseAppRoute("tab=conta&section=planos").contaSection, "planos");
  assert.equal(parseAppRoute("tab=pets&section=vacinas").petSection, "vacinas");
  assert.equal(parseAppRoute("tab=conta&upgrade=1").contaSection, "planos");
  assert.equal(parseAppRoute("tab=pets&petId=pet-1").petId, "pet-1");
});

test("parâmetros novos têm prioridade e buildAppRoute omite padrões", () => {
  assert.equal(buildAppRoute({ tab: "pets", petId: "p1", petSection: "peso" }), "tab=pets&petId=p1&petSection=peso");
  assert.equal(buildAppRoute({ tab: "conta", contaSection: "planos" }), "tab=conta&contaSection=planos");
  assert.equal(buildAppRoute({ tab: "conta", contaSection: "geral" }), "tab=conta");
  assert.equal(buildAppRoute({ tab: "clube", clubeSection: "petiscos" }), "tab=clube&clubeSection=petiscos");
  assert.equal(buildAppRoute(parseAppRoute("tab=pets&petId=p1&petSection=rg")), "tab=pets&petId=p1&petSection=rg");
});

test("resolveSafeNext só aceita caminhos internos do site", () => {
  assert.equal(resolveSafeNext("/app?tab=conta&contaSection=planos"), "/app?tab=conta&contaSection=planos");
  assert.equal(resolveSafeNext("https://externo.com/app"), undefined);
  assert.equal(resolveSafeNext("//externo.com/app"), undefined);
  assert.equal(resolveSafeNext("/\\externo.com"), undefined);
  assert.equal(resolveSafeNext("/api/account/plan"), undefined);
  assert.equal(resolveSafeNext(""), undefined);
});
