import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, setSessionCookie, signSessionToken, startUserSession } from "@/lib/auth";
import { changePasswordSchema, setupPasswordSchema } from "@/lib/account-form";
import { secretsMatch } from "@/lib/admin-auth";
import { hashPassword, verifyPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";

export async function PATCH(request: NextRequest) {
  const user = await getSessionUser({ allowRestricted: true });
  if (!user) return NextResponse.json({ error: "Entre para acessar sua conta." }, { status: 401 });

  try {
    const account = await prisma.user.findUnique({
      where: { id: user.id, sessionVersion: user.sessionVersion },
      select: { passwordHash: true, passwordSetupHash: true, passwordSetupExpiresAt: true },
    });
    if (!account) return NextResponse.json({ error: "Entre novamente para acessar sua conta." }, { status: 401 });

    const body: unknown = await request.json().catch(() => null);
    let password: string;
    let setupHash: string | undefined;
    if (account.passwordHash) {
      const parsed = changePasswordSchema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
      if (!(await verifyPassword(parsed.data.currentPassword, account.passwordHash))) {
        return NextResponse.json({ error: "A senha atual está incorreta." }, { status: 401 });
      }
      password = parsed.data.newPassword;
    } else {
      const parsed = setupPasswordSchema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
      setupHash = createHash("sha256").update(parsed.data.setupCode).digest("hex");
      if (!account.passwordSetupHash || !secretsMatch(setupHash, account.passwordSetupHash) || !account.passwordSetupExpiresAt || account.passwordSetupExpiresAt <= new Date()) {
        return NextResponse.json({ error: "Código individual inválido ou expirado." }, { status: 401 });
      }
      password = parsed.data.newPassword;
    }

    const passwordHash = await hashPassword(password);
    const updated = await prisma.user.updateMany({
      where: {
        id: user.id,
        sessionVersion: user.sessionVersion,
        ...(setupHash ? { passwordSetupHash: setupHash, passwordSetupExpiresAt: { gt: new Date() } } : {}),
      },
      data: {
        passwordHash,
        accessCode: "",
        passwordSetupHash: null,
        passwordSetupExpiresAt: null,
        sessionVersion: { increment: 1 },
      },
    });
    if (!updated.count) {
      return NextResponse.json({ error: "Sua sessão ou código mudou. Entre novamente para continuar." }, { status: 409 });
    }

    const session = await startUserSession(user.id, request.headers.get("user-agent"));
    await prisma.userSession.updateMany({
      where: { userId: user.id, id: { not: session.id } },
      data: { revokedAt: new Date() },
    });
    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      nome: user.nome,
      sessionVersion: user.sessionVersion + 1,
      sessionId: session.id,
    });
    await setSessionCookie(token);
    return NextResponse.json({ hasPassword: true });
  } catch {
    console.error("Falha inesperada ao atualizar uma senha.");
    return NextResponse.json({ error: "Não foi possível atualizar a senha. Tente novamente." }, { status: 500 });
  }
}
