import { NextResponse } from "next/server";
import { clearSessionCookie, getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST() {
  const user = await getSessionUser({ allowRestricted: true });
  if (user?.sessionId) {
    await prisma.userSession.updateMany({
      where: { id: user.sessionId, userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
