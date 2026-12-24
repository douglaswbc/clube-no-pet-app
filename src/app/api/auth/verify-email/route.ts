import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { consumeAccountCode } from "@/lib/account-email-code";
import { accountEmailCodeSchema, accountEmailSchema, newPasswordSchema } from "@/lib/account-form";
import { getMembership } from "@/lib/membership";
import { prisma } from "@/lib/prisma";
import { persistentRateLimit } from "@/lib/rate-limit";
import { setSessionCookie, signSessionToken, startUserSession } from "@/lib/auth";
import { recordAcquisitionLead } from "@/lib/acquisition";
import { linkReferralCode } from "@/lib/referral-link";
import { hashPassword } from "@/lib/password";
import { termsVersion } from "@/lib/terms";

const verifySchema = z.object({
  email: accountEmailSchema,
  code: accountEmailCodeSchema,
  nome: z.string().trim().min(2, "Informe seu nome.").max(120, "Use até 120 caracteres."),
  password: newPasswordSchema,
  acceptedTerms: z.literal(true, "Aceite os Termos de Uso e a Política de Privacidade para continuar."),
  referralCode: z.string().max(40).optional(),
  utmSource: z.string().max(120).optional(),
  utmMedium: z.string().max(120).optional(),
  utmCampaign: z.string().max(160).optional(),
  utmContent: z.string().max(160).optional(),
  utmTerm: z.string().max(160).optional(),
});

/** Confirma o e-mail do cadastro gratuito e já inicia a sessão. */
export async function POST(request: NextRequest) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local";
  const limit = await persistentRateLimit(`verify-email:${ip}`, 15, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Muitas tentativas. Aguarde alguns minutos e tente novamente." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } }
    );
  }

  const parsed = verifySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }
  const { email, code, nome, password } = parsed.data;

  try {
    const user = await prisma.$transaction(async (tx) => {
      const account = await tx.user.findUnique({
        where: { email },
        select: {
          id: true,
          nome: true,
          sessionVersion: true,
          emailVerificationPending: true,
        },
      });
      if (!account?.emailVerificationPending) return null;
      if (!(await consumeAccountCode(tx, email, "signup", code, account))) return null;
      return tx.user.update({
        where: { id: account.id },
        data: {
          nome,
          passwordHash: await hashPassword(password),
          termsAcceptedAt: new Date(),
          termsVersion,
          emailVerifiedAt: new Date(),
          emailVerificationPending: false,
        },
        select: { id: true, nome: true, sessionVersion: true },
      });
    });

    if (!user) {
      return NextResponse.json(
        { error: "Código inválido ou expirado. Solicite um novo código." },
        { status: 401 }
      );
    }

    try {
      await recordAcquisitionLead({
        userId: user.id,
        landingPath: "/cadastro",
        referralCode: parsed.data.referralCode,
        utmSource: parsed.data.utmSource,
        utmMedium: parsed.data.utmMedium,
        utmCampaign: parsed.data.utmCampaign,
        utmContent: parsed.data.utmContent,
        utmTerm: parsed.data.utmTerm,
      });
    } catch {
      // Atribuição é complementar e nunca impede a confirmação da conta.
      console.error("Falha ao registrar a origem de aquisição.");
    }

    try {
      if (parsed.data.referralCode) await linkReferralCode({ userId: user.id, code: parsed.data.referralCode });
    } catch {
      console.error("Falha ao registrar a indicação pendente.");
    }

    const membership = await getMembership(email, "automatic", false);
    const session = await startUserSession(user.id, request.headers.get("user-agent"));
    const token = await signSessionToken({
      userId: user.id,
      email,
      nome: user.nome,
      sessionVersion: user.sessionVersion,
      sessionId: session.id,
    });
    await setSessionCookie(token);

    return NextResponse.json({
      user: {
        id: user.id,
        email,
        nome: user.nome,
        membership,
      },
      verified: true,
    });
  } catch {
    console.error("Falha ao confirmar o e-mail do cadastro.");
    return NextResponse.json(
      { error: "Não foi possível confirmar o e-mail. Tente novamente." },
      { status: 500 }
    );
  }
}
