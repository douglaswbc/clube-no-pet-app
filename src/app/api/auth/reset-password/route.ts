import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { consumeAccountCode } from "@/lib/account-email-code";
import { accountEmailCodeSchema, accountEmailSchema, newPasswordSchema, setupCodeSchema } from "@/lib/account-form";
import { secretsMatch } from "@/lib/admin-auth";
import { hashPassword, hashSetupCode } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { persistentRateLimit } from "@/lib/rate-limit";
import { termsVersion } from "@/lib/terms";

const resetPassword = z.object({
  email: accountEmailSchema,
  code: setupCodeSchema,
  password: newPasswordSchema,
  acceptedTerms: z.literal(true, "Aceite os Termos de Uso e a Política de Privacidade para continuar."),
});

export async function POST(request: NextRequest) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "local";
  const ipLimit = await persistentRateLimit(`reset-password:ip:${ip}`, 10, 15 * 60 * 1000);
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: "Muitas tentativas. Aguarde alguns minutos e tente novamente." },
      { status: 429, headers: { "Retry-After": String(ipLimit.retryAfter) } }
    );
  }

  const parsed = resetPassword.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const { email, code, password } = parsed.data;
  const emailLimit = await persistentRateLimit(`reset-password:email:${email}`, 8, 15 * 60 * 1000);
  if (!emailLimit.allowed) {
    return NextResponse.json(
      { error: "Muitas tentativas. Aguarde alguns minutos e tente novamente." },
      { status: 429, headers: { "Retry-After": String(emailLimit.retryAfter) } }
    );
  }
  try {
    const changed = await prisma.$transaction(async (tx) => {
      const account = await tx.user.findUnique({
        where: { email },
        select: { id: true, sessionVersion: true, passwordHash: true, passwordSetupHash: true, passwordSetupExpiresAt: true },
      });
      if (!account) return false;
      const setupHash = hashSetupCode(code);
      const usingSetupCode = !account.passwordHash && account.passwordSetupHash && account.passwordSetupExpiresAt &&
        account.passwordSetupExpiresAt > new Date() && secretsMatch(setupHash, account.passwordSetupHash);
      if (!usingSetupCode) {
        const emailCode = accountEmailCodeSchema.safeParse(code);
        if (!emailCode.success || !(await consumeAccountCode(tx, email, "recovery", emailCode.data, account))) return false;
      }

      const updated = await tx.user.updateMany({
        where: {
          id: account.id, sessionVersion: account.sessionVersion,
          ...(usingSetupCode ? { passwordHash: null, passwordSetupHash: setupHash, passwordSetupExpiresAt: { gt: new Date() } } : {}),
        },
        data: {
          passwordHash: await hashPassword(password),
          sessionVersion: { increment: 1 },
          accessCode: "",
          passwordSetupHash: null,
          passwordSetupExpiresAt: null,
          termsAcceptedAt: new Date(),
          termsVersion,
        },
      });
      if (!updated.count && !usingSetupCode) throw new Error("A conta mudou durante a recuperação.");
      if (updated.count === 1) {
        await tx.userSession.updateMany({
          where: { userId: account.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      return updated.count === 1;
    });
    if (!changed) {
      return NextResponse.json({ error: "Código inválido ou expirado. Solicite um novo código." }, { status: 401 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    console.error("Falha ao recuperar a senha.");
    return NextResponse.json({ error: "Não foi possível redefinir a senha. Tente novamente." }, { status: 500 });
  }
}
