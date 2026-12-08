import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 64;
const SCRYPT_OPTIONS = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

export function hashSetupCode(code: string) {
  return createHash("sha256").update(code).digest("hex");
}

export function issuePasswordSetupCode() {
  const setupCode = randomBytes(6).toString("base64url");
  return {
    setupCode,
    data: {
      passwordSetupHash: hashSetupCode(setupCode),
      passwordSetupExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  };
}

function deriveKey(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, SCRYPT_OPTIONS, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt);
  return `scrypt-v1:${salt.toString("base64url")}:${key.toString("base64url")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [version, saltText, keyText] = stored.split(":");
  if (version !== "scrypt-v1" || !saltText || !keyText) return false;
  const salt = Buffer.from(saltText, "base64url");
  const expected = Buffer.from(keyText, "base64url");
  if (salt.length !== 16 || expected.length !== KEY_LENGTH) return false;
  return timingSafeEqual(await deriveKey(password, salt), expected);
}
