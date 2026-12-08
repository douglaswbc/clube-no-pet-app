import { after, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { accountEmailSchema } from "@/lib/account-form";
import { accountEmailPurposes, deliverAccountCode, resendConfig } from "@/lib/account-email-code";

const requestCode = z.object({ email: accountEmailSchema, purpose: z.enum(accountEmailPurposes) });

export async function POST(request: NextRequest) {
  const parsed = requestCode.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Informe um e-mail válido." }, { status: 400 });
  if (!resendConfig()) {
    return NextResponse.json({ error: "O envio de e-mails está indisponível no momento." }, { status: 503 });
  }

  const { email, purpose } = parsed.data;
  after(async () => {
    try {
      await deliverAccountCode(email, purpose, "request");
    } catch {
      console.error("Falha ao enviar código de conta.");
    }
  });
  return NextResponse.json({ ok: true }, { status: 202 });
}
