import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { deliverAccountCode, resendConfig } from "@/lib/account-email-code";
import { accountEmailSchema } from "@/lib/account-form";
import { prisma } from "@/lib/prisma";
import { persistentRateLimit } from "@/lib/rate-limit";
import { recordAcquisitionLead } from "@/lib/acquisition";
import { linkReferralCode } from "@/lib/referral-link";

const signupSchema = z.object({
  email: accountEmailSchema,
  website: z.string().max(0, "Não foi possível concluir o cadastro.").optional(),
  referralCode: z.string().max(40).optional(),
  utmSource: z.string().max(120).optional(),
  utmMedium: z.string().max(120).optional(),
  utmCampaign: z.string().max(160).optional(),
  utmContent: z.string().max(160).optional(),
  utmTerm: z.string().max(160).optional(),
});

function clientIp(request: NextRequest) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local"
  );
}

function codeDeliveryResponse(email: string, delivery: { status: string; code?: string }) {
  return NextResponse.json(
    {
      ok: true,
      verificationRequired: true,
      email,
      delivery: delivery.status,
      // Apenas em desenvolvimento sem Resend configurado. Em produção o código
      // é enviado exclusivamente por e-mail.
      ...(delivery.status === "dev" && delivery.code ? { devCode: delivery.code } : {}),
    },
    { status: 202 }
  );
}

/** Cadastro gratuito com verificação de e-mail. Não exige pagamento nem cartão. */
export async function POST(request: NextRequest) {
  if (process.env.FREEMIUM_PREVIEW_ENABLED !== "true") {
    return NextResponse.json({ error: "Cadastro gratuito indisponível." }, { status: 404 });
  }

  const ip = clientIp(request);
  const ipLimit = await persistentRateLimit(`signup:ip:${ip}`, 8, 60 * 60 * 1000);
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: "Muitas tentativas de cadastro. Aguarde alguns minutos." },
      { status: 429, headers: { "Retry-After": String(ipLimit.retryAfter) } }
    );
  }

  const parsed = signupSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }
  const { email } = parsed.data;

  const emailLimit = await persistentRateLimit(`signup:email:${email}`, 3, 60 * 60 * 1000);
  if (!emailLimit.allowed) {
    return NextResponse.json(
      { error: "Muitas tentativas para este e-mail. Aguarde alguns minutos." },
      { status: 429, headers: { "Retry-After": String(emailLimit.retryAfter) } }
    );
  }

  const config = await resendConfig();
  if (!config && process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "O cadastro está temporariamente indisponível. Tente novamente mais tarde." },
      { status: 503 }
    );
  }

  try {
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true, emailVerificationPending: true },
    });

    if (existing && !existing.emailVerificationPending) {
      return NextResponse.json(
        { error: "Já existe uma conta com este e-mail. Entre ou recupere sua senha." },
        { status: 409 }
      );
    }

    let createdUserId: string | null = null;
    if (!existing) {
      const created = await prisma.user.create({
        data: {
          email,
          nome: "",
          accessCode: "",
          emailVerificationPending: true,
          legacyMember: false,
        },
        select: { id: true },
      });
      createdUserId = created.id;
    }

    // Registra a origem de aquisição de forma transparente (sem expor dados ao parceiro).
    // A regra first-touch fica centralizada em src/lib/acquisition.ts e uma falha
    // de atribuição nunca impede o envio do código de confirmação.
    const userId = existing?.id || createdUserId;
    if (userId) {
      try {
        await recordAcquisitionLead({
          userId,
          landingPath: "/cadastro",
          referralCode: parsed.data.referralCode,
          utmSource: parsed.data.utmSource,
          utmMedium: parsed.data.utmMedium,
          utmCampaign: parsed.data.utmCampaign,
          utmContent: parsed.data.utmContent,
          utmTerm: parsed.data.utmTerm,
        });
      } catch {
        console.error("Falha ao registrar a origem de aquisição.");
      }
      try {
        if (parsed.data.referralCode) await linkReferralCode({ userId, code: parsed.data.referralCode });
      } catch {
        console.error("Falha ao registrar a indicação pendente.");
      }
    }

    let delivery;
    try {
      delivery = await deliverAccountCode(email, "signup", "request");
    } catch {
      console.error("Falha ao enviar o código de confirmação do cadastro.");
      return NextResponse.json(
        { error: "Conta criada, mas não foi possível enviar o código agora. Use a opção de reenviar em alguns minutos." },
        { status: 503 }
      );
    }

    if (delivery.status === "skipped") {
      return NextResponse.json(
        { error: "Não foi possível enviar o código de confirmação. Aguarde um minuto e tente novamente." },
        { status: 429 }
      );
    }

    return codeDeliveryResponse(email, delivery);
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return NextResponse.json(
        { error: "Já existe uma conta com este e-mail. Entre ou recupere sua senha." },
        { status: 409 }
      );
    }
    console.error("Falha inesperada no cadastro gratuito.");
    return NextResponse.json(
      { error: "Não foi possível concluir o cadastro. Tente novamente." },
      { status: 500 }
    );
  }
}
