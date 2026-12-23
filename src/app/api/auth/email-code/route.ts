import { after, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { accountEmailSchema } from "@/lib/account-form";
import { deliverAccountCode, resendConfig } from "@/lib/account-email-code";
import { persistentRateLimit } from "@/lib/rate-limit";

const requestCode = z.object({ email: accountEmailSchema, purpose: z.enum(["activation", "recovery"]) });

export async function POST(request: NextRequest) {
  const parsed = requestCode.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Informe um e-mail válido." }, { status: 400 });
  if (!(await resendConfig())) {
    return NextResponse.json({ error: "O envio de e-mails está indisponível no momento." }, { status: 503 });
  }

  const { email, purpose } = parsed.data;
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "local";
  const ipLimit = await persistentRateLimit(`email-code:ip:${ip}`, 10, 60 * 60 * 1000);
  const emailLimit = await persistentRateLimit(`email-code:email:${email}`, 5, 60 * 60 * 1000);
  if (!ipLimit.allowed || !emailLimit.allowed) {
    const retryAfter = Math.max(ipLimit.retryAfter, emailLimit.retryAfter);
    return NextResponse.json(
      { error: "Muitos pedidos de código. Aguarde alguns minutos." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  after(async () => {
    try {
      await deliverAccountCode(email, purpose, "request");
    } catch {
      console.error("Falha ao enviar código de conta.");
    }
  });
  return NextResponse.json({ ok: true }, { status: 202 });
}
