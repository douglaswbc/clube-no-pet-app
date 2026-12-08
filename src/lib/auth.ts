import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getMembership } from "@/lib/membership";

export const SESSION_COOKIE_NAME = "clube_no_pet_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 30; // 30 dias

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ||
    "clube-no-pet-dev-secret-change-in-production-32bytes";
  return new TextEncoder().encode(secret);
}

export interface SessionPayload {
  userId: string;
  email: string;
  nome: string;
  sessionVersion: number;
  sessionId?: string;
}

export async function signSessionToken(
  payload: SessionPayload
): Promise<string> {
  return new SignJWT({
    userId: payload.userId,
    email: payload.email,
    nome: payload.nome,
    sessionVersion: payload.sessionVersion,
    sessionId: payload.sessionId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (
      typeof payload.userId === "string" &&
      typeof payload.email === "string" &&
      typeof payload.nome === "string"
    ) {
      return {
        userId: payload.userId,
        email: payload.email,
        nome: payload.nome,
        sessionVersion: typeof payload.sessionVersion === "number" ? payload.sessionVersion : 0,
        sessionId: typeof payload.sessionId === "string" ? payload.sessionId : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSessionUser({ allowRestricted = false } = {}) {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId, sessionVersion: payload.sessionVersion },
    select: {
      id: true,
      email: true,
      nome: true,
      createdAt: true,
      sessionVersion: true,
      accessOverride: true,
    },
  });

  if (!user) return null;

  if (payload.sessionId) {
    const session = await prisma.userSession.findUnique({
      where: { id: payload.sessionId },
      select: { userId: true, revokedAt: true, expiresAt: true },
    });
    if (
      !session ||
      session.userId !== user.id ||
      session.revokedAt ||
      session.expiresAt.getTime() <= Date.now()
    ) {
      return null;
    }
  }

  const membership = await getMembership(user.email, user.accessOverride);
  return allowRestricted || membership.allowed
    ? { ...user, sessionId: payload.sessionId, membership }
    : null;
}

export async function startUserSession(userId: string, userAgent: string | null) {
  return prisma.userSession.create({
    data: {
      userId,
      userAgent: (userAgent ?? "").slice(0, 255),
      expiresAt: new Date(Date.now() + SESSION_DURATION_SECONDS * 1000),
    },
  });
}
