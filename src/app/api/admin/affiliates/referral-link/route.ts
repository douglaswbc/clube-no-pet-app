import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/admin-auth";
import { recordAdminAction } from "@/lib/admin-audit";
import { ReferralLinkError, replaceLinkedReferral } from "@/lib/referral-link";

const bodySchema = z.object({
  userId: z.string().trim().min(1).max(64),
  code: z.string().trim().min(1, "Informe o novo código.").max(32),
  reason: z.string().trim().min(10, "Informe o motivo da correção (mín. 10 caracteres).").max(500),
});

/** Corrige o vínculo de indicação de um tutor. Exige motivo e registra auditoria. */
export async function POST(request: NextRequest) {
  const admin = await getAdminSession("affiliates.write");
  if (!admin) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dados inválidos." }, { status: 400 });
  }

  try {
    const linked = await replaceLinkedReferral({ userId: parsed.data.userId, code: parsed.data.code });
    await recordAdminAction({
      adminEmail: admin.email,
      action: "referral_link_corrected",
      targetType: "user",
      targetId: parsed.data.userId,
      summary: `Vínculo corrigido para ${linked.kind} ${linked.code}. Motivo: ${parsed.data.reason}`,
    });
    return NextResponse.json({ linked }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof ReferralLinkError) {
      const status = error.field === "already_linked" ? 409 : 400;
      return NextResponse.json({ error: error.message }, { status });
    }
    const code = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    if (code === "P2025" || code === "P2003") {
      return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
    }
    console.error("Falha ao corrigir vínculo de indicação.", error instanceof Error ? error.message : undefined);
    return NextResponse.json({ error: "Não foi possível corrigir o vínculo. Tente novamente." }, { status: 500 });
  }
}
