import { SignJWT, jwtVerify } from "jose";
import { jwtSecret } from "@/lib/secrets";

export const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 30; // 30 dias

export interface SessionPayload {
  userId: string;
  email: string;
  nome: string;
  sessionVersion: number;
  sessionId?: string;
}

function getJwtSecret(): Uint8Array {
  return new TextEncoder().encode(jwtSecret());
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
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

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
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
