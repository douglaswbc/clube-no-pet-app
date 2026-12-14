import test from "node:test";
import assert from "node:assert/strict";
import {
  emailTemplateDefinitions,
  maskEmail,
  maskPhone,
  normalizeWhatsAppPhone,
  renderEmailTemplate,
  unknownTemplateVariables,
} from "./email-templates";

test("todos os modelos padrão usam apenas variáveis declaradas", () => {
  for (const definition of emailTemplateDefinitions()) {
    assert.deepEqual(
      unknownTemplateVariables(definition.subject, definition.variables),
      [],
      `assunto de ${definition.key}`
    );
    assert.deepEqual(
      unknownTemplateVariables(definition.body, definition.variables),
      [],
      `corpo de ${definition.key}`
    );
  }
});

test("renderEmailTemplate substitui variáveis permitidas e ignora desconhecidas", () => {
  const text = "Olá, {{nome}}! Código {{codigo}}. Desconhecido: {{outro}}.";
  assert.equal(renderEmailTemplate(text, { nome: "Ana", codigo: "123456" }), "Olá, Ana! Código 123456. Desconhecido: .");
});

test("unknownTemplateVariables aponta variáveis fora da lista", () => {
  assert.deepEqual(unknownTemplateVariables("{{nome}} {{senha}}", ["nome"]), ["senha"]);
  assert.deepEqual(unknownTemplateVariables("{{ nome }}", ["nome"]), []);
});

test("máscaras não expõem dados pessoais completos", () => {
  assert.equal(maskEmail("ana@exemplo.com.br"), "a***@exemplo.com.br");
  assert.equal(maskEmail("sem-arroba"), "***");
  assert.equal(maskPhone("(11) 98765-4321"), "***4321");
  assert.equal(maskPhone("12"), "***");
});

test("normalizeWhatsAppPhone aceita números brasileiros e rejeita inválidos", () => {
  assert.deepEqual(normalizeWhatsAppPhone("(11) 98765-4321"), { phone: "+5511987654321", valid: true });
  assert.deepEqual(normalizeWhatsAppPhone("+55 11 98765-4321"), { phone: "+5511987654321", valid: true });
  assert.deepEqual(normalizeWhatsAppPhone("123"), { phone: "", valid: false });
  assert.deepEqual(normalizeWhatsAppPhone(""), { phone: "", valid: false });
});
