import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";

const cookieName = "clube_no_pet_admin";
const sessionSeconds = 60 * 60 * 4;
const scope = "clube-no-pet-admin";

function credentials() {
  if (process.env.ADMIN_LEGACY_LOGIN_ENABLED === "false") return null;
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const secret = process.env.ADMIN_SESSION_SECRET;
  return email && password && password.length >= 16 && secret && secret.length >= 32
    ? { email, password, secret }
    : null;
}

export function secretsMatch(value: string, expected: string) {
  const digest = (text: string) => createHash("sha256").update(text).digest();
  return timingSafeEqual(digest(value), digest(expected));
}

function sessionKey(config: NonNullable<ReturnType<typeof credentials>>) {
  return createHmac("sha256", config.secret)
    .update(JSON.stringify([scope, config.email, config.password]))
    .digest();
}

export function isLegacyAdminConfigured() {
  return Boolean(credentials());
}

export async function openLegacyAdminSession(email: string, password: string) {
  const config = credentials();
  if (!config || !secretsMatch(password, config.password) || !secretsMatch(email.toLowerCase().trim(), config.email)) {
    return false;
  }

  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(scope)
    .setAudience(scope)
    .setSubject(config.email)
    .setIssuedAt()
    .setExpirationTime(`${sessionSeconds}s`)
    .sign(sessionKey(config));

  (await cookies()).set(cookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: sessionSeconds,
  });
  return true;
}

export async function getLegacyAdminSession() {
  const config = credentials();
  if (!config) return null;
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, sessionKey(config), {
      algorithms: ["HS256"],
      issuer: scope,
      audience: scope,
      subject: config.email,
    });
    return { email: payload.sub as string, authenticatedAt: new Date((payload.iat ?? 0)*1000) };
  } catch {
    return null;
  }
}

export async function closeLegacyAdminSession() {
  (await cookies()).delete(cookieName);
}
