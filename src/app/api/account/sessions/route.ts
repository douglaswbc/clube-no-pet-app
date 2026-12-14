import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, setSessionCookie, signSessionToken, startUserSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getSessionUser({ allowRestricted: true });
  if (!user) return NextResponse.json({ error: "Entre para ver suas sessões." }, { status: 401 });

  const sessions = await prisma.userSession.findMany({
    where: {
      userId: user.id,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
    select: { id: true, userAgent: true, createdAt: true, lastSeenAt: true },
  });

  return NextResponse.json({
    sessions: sessions.map((session) => ({
      ...session,
      current: session.id === user.sessionId,
    })),
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function DELETE(request: NextRequest) {
  const user = await getSessionUser({ allowRestricted: true });
  if (!user) return NextResponse.json({ error: "Entre para encerrar suas sessões." }, { status: 401 });

  const updated = await prisma.user.updateMany({
    where: { id: user.id, sessionVersion: user.sessionVersion },
    data: { sessionVersion: { increment: 1 } },
  });
  if (!updated.count) {
    return NextResponse.json({ error: "Sua sessão mudou. Entre novamente." }, { status: 409 });
  }

  await prisma.userSession.updateMany({
    where: { userId: user.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });

  const session = await startUserSession(user.id, request.headers.get("user-agent"));
  const token = await signSessionToken({
    userId: user.id,
    email: user.email,
    nome: user.nome,
    sessionVersion: user.sessionVersion + 1,
    sessionId: session.id,
  });
  await setSessionCookie(token);

  return NextResponse.json({ ok: true });
}
