import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { getLinkedReferral } from "@/lib/referral-link";

export const dynamic = "force-dynamic";

/** Vínculo de indicação atual de uma conta, para a correção administrativa. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getAdminSession("affiliates.read"))) {
    return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  }
  const { id } = await params;
  const linked = await getLinkedReferral(id);
  return NextResponse.json({ linked }, { headers: { "Cache-Control": "private, no-store" } });
}
