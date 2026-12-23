import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getReferralSummary } from "@/lib/referral";

/** Código pessoal de indicação e contagem de indicações do tutor. */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
  const summary = await getReferralSummary(user.id);
  return NextResponse.json(summary, { headers: { "Cache-Control": "no-store" } });
}
