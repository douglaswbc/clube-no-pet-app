import assert from "node:assert/strict";
import test from "node:test";
import { isAllowedRequestOrigin } from "./request-origin";

test("aceita requisições sem Origin de clientes que não são navegadores", () => {
  assert.equal(isAllowedRequestOrigin({ origin: null, host: "clube.local" }), true);
});

test("aceita a mesma origem da requisição", () => {
  assert.equal(
    isAllowedRequestOrigin({
      origin: "https://clube.exemplo.com.br",
      host: "clube.exemplo.com.br",
      secFetchSite: "same-origin",
    }),
    true
  );
});

test("aceita a origem configurada quando o proxy reescreve o host", () => {
  assert.equal(
    isAllowedRequestOrigin({
      origin: "https://clube.exemplo.com.br",
      host: "interno:3000",
      siteUrl: "https://clube.exemplo.com.br",
    }),
    true
  );
});

test("aceita host encaminhado pelo proxy reverso", () => {
  assert.equal(
    isAllowedRequestOrigin({
      origin: "https://app.exemplo.com.br",
      host: "127.0.0.1:3000",
      forwardedHost: "app.exemplo.com.br",
    }),
    true
  );
});

test("recusa origem de outro site", () => {
  assert.equal(
    isAllowedRequestOrigin({
      origin: "https://malicioso.example",
      host: "clube.exemplo.com.br",
    }),
    false
  );
});

test("recusa Origin nulo e valores inválidos", () => {
  assert.equal(isAllowedRequestOrigin({ origin: "null", host: "clube.exemplo.com.br" }), false);
  assert.equal(isAllowedRequestOrigin({ origin: "javascript:alert(1)", host: "clube.exemplo.com.br" }), false);
  assert.equal(isAllowedRequestOrigin({ origin: "clube.exemplo.com.br", host: "clube.exemplo.com.br" }), false);
});

test("recusa quando o navegador declara cross-site mesmo sem Origin", () => {
  assert.equal(
    isAllowedRequestOrigin({ origin: null, host: "clube.exemplo.com.br", secFetchSite: "cross-site" }),
    false
  );
});

test("recusa quando não há host conhecido para comparar", () => {
  assert.equal(isAllowedRequestOrigin({ origin: "https://clube.exemplo.com.br", host: "" }), false);
});
