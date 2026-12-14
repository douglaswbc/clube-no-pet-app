import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { signSessionToken, setSessionCookie, startUserSession } from "@/lib/auth";
import { accountEmailCodeSchema, accountEmailSchema, newPasswordSchema } from "@/lib/account-form";
import { consumeAccountCode } from "@/lib/account-email-code";
import { hashPassword, verifyPassword } from "@/lib/password";
import { getMembership, hasPaidSubscription } from "@/lib/membership";
import { persistentRateLimit, resetPersistentRateLimit } from "@/lib/rate-limit";
import { termsVersion } from "@/lib/terms";

function invalidLogin() {
  return NextResponse.json({ error: "E-mail ou senha inválidos." }, { status: 401 });
}

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
      || request.headers.get("x-real-ip")
      || "local";
    const limit = await persistentRateLimit(`login:${ip}`, 12, 10 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Muitas tentativas. Aguarde alguns minutos e tente novamente." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfter) } }
      );
    }

    const body = await request.json().catch(() => null);
    const parsedEmail = accountEmailSchema.safeParse(body?.email);
    if (!parsedEmail.success) {
      return NextResponse.json({ error: "Informe um e-mail válido." }, { status: 400 });
    }

    const email = parsedEmail.data;
    const emailLimit = await persistentRateLimit(`login:email:${email}`, 10, 10 * 60 * 1000);
    if (!emailLimit.allowed) {
      return NextResponse.json(
        { error: "Muitas tentativas. Aguarde alguns minutos e tente novamente." },
        { status: 429, headers: { "Retry-After": String(emailLimit.retryAfter) } }
      );
    }
    const password = typeof body.password === "string" ? body.password : "";
    const isRegistration = body.mode === "register";
    let user;

    if (isRegistration) {
      if (body.acceptedTerms !== true) {
        return NextResponse.json({ error: "Aceite os Termos de Uso e a Política de Privacidade para continuar." }, { status: 400 });
      }
      const code = accountEmailCodeSchema.safeParse(body.accessCode);
      if (!code.success) {
        return NextResponse.json({ error: code.error.issues[0].message }, { status: 400 });
      }
      const parsedPassword = newPasswordSchema.safeParse(password);
      if (!parsedPassword.success) {
        return NextResponse.json({ error: parsedPassword.error.issues[0].message }, { status: 400 });
      }

      const nome = typeof body.nome === "string" ? body.nome.trim() : "";
      user = await prisma.$transaction(async (tx) => {
        if (await tx.user.findUnique({ where: { email }, select: { id: true } })) return null;
        if (!(await hasPaidSubscription(email, tx)) || !(await consumeAccountCode(tx, email, "activation", code.data))) return null;
        return tx.user.create({
          data: {
            email,
            nome: nome || email.split("@")[0],
            accessCode: "",
            passwordHash: await hashPassword(parsedPassword.data),
            termsAcceptedAt: new Date(),
            termsVersion,
          },
        });
      });
      if (!user) {
        return NextResponse.json({ error: "Confira o e-mail da compra e o código recebido. Se precisar, solicite outro código." }, { status: 401 });
      }
    } else {
      user = await prisma.user.findUnique({ where: { email } });
      if (!user?.passwordHash || user.emailVerificationPending || !password || password.length > 128 || !(await verifyPassword(password, user.passwordHash))) {
        return invalidLogin();
      }
    }

    const { id, nome, sessionVersion, termsAcceptedAt } = user;
    await resetPersistentRateLimit(`login:email:${email}`);
    const membership = await getMembership(email, user.accessOverride, user.legacyMember);
    const session = await startUserSession(id, request.headers.get("user-agent"));
    const token = await signSessionToken({ userId: id, email, nome, sessionVersion, sessionId: session.id });
    await setSessionCookie(token);

    return NextResponse.json({
      user: {
        id,
        email,
        nome,
        membership,
        termsAcceptedAt: termsAcceptedAt ? termsAcceptedAt.toISOString() : null,
        termsVersion: user.termsVersion,
      },
      isNewUser: isRegistration,
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "Já existe uma conta para este e-mail. Use a opção Já tenho acesso." }, { status: 409 });
    }
    console.error("Falha inesperada na autenticação.");
    return NextResponse.json({ error: "Não foi possível realizar o acesso. Tente novamente." }, { status: 500 });
  }
}
