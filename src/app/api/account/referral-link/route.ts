import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { ReferralLinkError, linkReferralCode } from "@/lib/referral-link";

const bodySchema = z.object({
  code: z.string().trim().min(1, "Informe um código de indicação.").max(32),
});

/** Conclui o vínculo permanente do código informado pelo tutor. */
export async function POST(request: NextRequest) {
  const user = await getSessionUser({ allowRestricted: true });
  if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dados inválidos." }, { status: 400 });
  }

  try {
    const linked = await linkReferralCode({ userId: user.id, code: parsed.data.code });
    return NextResponse.json({ linked }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ReferralLinkError) {
      const status = error.field === "already_linked" ? 409 : 400;
      return NextResponse.json({ error: error.message }, { status });
    }
    console.error("Falha ao vincular código de indicação.", error instanceof Error ? error.message : undefined);
    return NextResponse.json({ error: "Não foi possível vincular o código. Tente novamente." }, { status: 500 });
  }
}
