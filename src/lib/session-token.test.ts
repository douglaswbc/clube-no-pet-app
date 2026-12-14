import assert from "node:assert/strict";
import { after, test } from "node:test";
import { SignJWT } from "jose";
import { signSessionToken, verifySessionToken } from "./session-token";

const previousSecret = process.env.JWT_SECRET;

function useSecret(secret: string) {
  process.env.JWT_SECRET = secret;
}

after(() => {
  if (previousSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = previousSecret;
});

test("token de sessão preserva os dados do titular", async () => {
  useSecret("s".repeat(40));
  const token = await signSessionToken({
    userId: "user-1",
    email: "ana@exemplo.test",
    nome: "Ana",
    sessionVersion: 4,
    sessionId: "session-1",
  });
  const payload = await verifySessionToken(token);
  assert.deepEqual(payload, {
    userId: "user-1",
    email: "ana@exemplo.test",
    nome: "Ana",
    sessionVersion: 4,
    sessionId: "session-1",
  });
});

test("token adulterado ou assinado com outro segredo é rejeitado", async () => {
  useSecret("a".repeat(40));
  const token = await signSessionToken({ userId: "user-1", email: "a@b.test", nome: "A", sessionVersion: 0 });
  const parts = token.split(".");
  const tampered = `${parts[0]}.${parts[1]}.${parts[2].slice(0, -2)}AA`;
  assert.equal(await verifySessionToken(tampered), null);

  useSecret("b".repeat(40));
  assert.equal(await verifySessionToken(token), null);
});

test("token expirado, inválido ou sem os campos obrigatórios é rejeitado", async () => {
  useSecret("c".repeat(40));
  const secret = new TextEncoder().encode(process.env.JWT_SECRET ?? "");
  const expired = await new SignJWT({ userId: "u", email: "e@e.test", nome: "N" })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("0s")
    .sign(secret);
  assert.equal(await verifySessionToken(expired), null);
  assert.equal(await verifySessionToken("nao-e-um-jwt"), null);

  const incomplete = await new SignJWT({ userId: "u" })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("1h")
    .sign(secret);
  assert.equal(await verifySessionToken(incomplete), null);
});
