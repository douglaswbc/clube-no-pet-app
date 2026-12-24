import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getReferralSummary } from "@/lib/referral";
import { getLinkedReferral } from "@/lib/referral-link";

/** Código pessoal de indicação, vínculo efetivo do tutor e contagens. */
export async function GET() {
  const user = await getSessionUser({ allowRestricted: true });
  if (!user) return NextResponse.json({ error: "Entre na sua conta." }, { status: 401 });
  const [summary, linked] = await Promise.all([getReferralSummary(user.id), getLinkedReferral(user.id)]);
  return NextResponse.json({ ...summary, linked }, { headers: { "Cache-Control": "no-store" } });
}
