import { createCipheriv, createDecipheriv, createHmac, randomBytes, createHash } from "node:crypto";
import { Secret, TOTP } from "otpauth";

function encryptionKey() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("Configure ADMIN_SESSION_SECRET com pelo menos 32 caracteres.");
  return createHmac("sha256",secret).update("clube-no-pet-admin-totp-v1").digest();
}
export function encryptAdminSecret(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm",encryptionKey(),iv);
  const encrypted = Buffer.concat([cipher.update(value,"utf8"),cipher.final()]);
  return ["v1",iv.toString("base64url"),cipher.getAuthTag().toString("base64url"),encrypted.toString("base64url")].join(".");
}
export function decryptAdminSecret(value: string) {
  const [version,iv,tag,data] = value.split(".");
  if (version !== "v1" || !iv || !tag || !data) throw new Error("Fator administrativo inválido.");
  const decipher = createDecipheriv("aes-256-gcm",encryptionKey(),Buffer.from(iv,"base64url"));
  decipher.setAuthTag(Buffer.from(tag,"base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data,"base64url")),decipher.final()]).toString("utf8");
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
