import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { termsVersion } from "@/lib/terms";

export async function POST() {
  const user = await getSessionUser({ allowRestricted: true });
  if (!user) {
    return NextResponse.json({ error: "Entre para continuar." }, { status: 401 });
  }

  const updated = await prisma.user.updateMany({
    where: { id: user.id, sessionVersion: user.sessionVersion },
    data: { termsAcceptedAt: new Date(), termsVersion },
  });
  if (!updated.count) {
    return NextResponse.json({ error: "Sua sessão mudou. Entre novamente para continuar." }, { status: 409 });
  }

  return NextResponse.json({ ok: true, termsAcceptedAt: new Date().toISOString(), termsVersion });
}
