import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getMembership } from "@/lib/membership";
import {
  SESSION_DURATION_SECONDS,
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
} from "@/lib/session-token";

export { SESSION_DURATION_SECONDS, signSessionToken, verifySessionToken };
export type { SessionPayload };

export const SESSION_COOKIE_NAME = "clube_no_pet_session";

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
    where: {
      id: payload.userId,
      sessionVersion: payload.sessionVersion,
      emailVerificationPending: false,
    },
    select: {
      id: true,
      email: true,
      nome: true,
      createdAt: true,
      sessionVersion: true,
      accessOverride: true,
      termsAcceptedAt: true,
      termsVersion: true,
      legacyMember: true,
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

  const membership = await getMembership(user.email, user.accessOverride, user.legacyMember);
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
