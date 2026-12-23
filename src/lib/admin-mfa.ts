import { randomBytes, createHash } from "node:crypto";
import { Secret, TOTP } from "otpauth";
import { decryptSecret, encryptSecret } from "@/lib/secret-box";

// Contexto fixo: preserva a leitura dos fatores TOTP já gravados no banco.
const adminSecretContext = "clube-no-pet-admin-totp-v1";
export function encryptAdminSecret(value: string) {
  return encryptSecret(value, adminSecretContext);
}
export function decryptAdminSecret(value: string) {
  try {
    return decryptSecret(value, adminSecretContext);
  } catch {
    throw new Error("Fator administrativo inválido.");
  }
}
export function newAdminTotp(email: string) {
  const secret = new Secret({size:20}).base32;
  return { secret, uri: new TOTP({issuer:"Clube Nó Pet Admin",label:email,secret,algorithm:"SHA1",digits:6,period:30}).toString() };
}
export function adminTotpCounter(secret: string, token: string, lastCounter: number, now = Date.now()) {
  if (!/^\d{6}$/.test(token)) return null;
  const totp = new TOTP({secret,algorithm:"SHA1",digits:6,period:30});
  const delta = totp.validate({token,timestamp:now,window:1});
  if (delta === null) return null;
  const counter = Math.floor(now/30_000)+delta;
  return counter > lastCounter ? counter : null;
}
export const adminTokenHash = (value: string) => createHash("sha256").update(value).digest("hex");
export function newAdminRecoveryCodes() {
  return Array.from({length:10},() => randomBytes(12).toString("hex").match(/.{1,6}/g)!.join("-"));
}
