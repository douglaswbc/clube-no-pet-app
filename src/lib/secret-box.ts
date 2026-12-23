import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";

/**
 * Criptografia simétrica de segredos gravados no banco (AES-256-GCM).
 *
 * A chave é derivada de `ADMIN_SESSION_SECRET` com um contexto fixo. Cada uso
 * (fator TOTP administrativo, credenciais de integração) passa um contexto
 * próprio: assim o mesmo segredo de ambiente protege dados diferentes sem que
 * um texto cifrado de um contexto possa ser decifrado como outro.
 *
 * O valor cifrado tem o formato `v1.<iv>.<tag>.<dados>` em base64url. Nunca
 * registre o valor em log nem o exponha em respostas de API.
 */
function encryptionKey(context: string) {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("Configure ADMIN_SESSION_SECRET com pelo menos 32 caracteres.");
  }
  return createHmac("sha256", secret).update(context).digest();
}

export function encryptSecret(value: string, context: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(context), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), encrypted.toString("base64url")].join(".");
}

export function decryptSecret(value: string, context: string) {
  const [version, iv, tag, data] = value.split(".");
  if (version !== "v1" || !iv || !tag || !data) throw new Error("Segredo cifrado inválido.");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(context), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
}
