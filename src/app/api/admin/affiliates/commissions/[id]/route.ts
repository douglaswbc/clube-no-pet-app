import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/admin-auth";
import { recordAdminAction } from "@/lib/admin-audit";
import { prisma } from "@/lib/prisma";

const bodySchema = z.object({
  status: z.enum(["pending", "paid", "reversed"]),
  notes: z.string().trim().max(500).optional().default(""),
});

/** Atualiza o repasse de uma comissão (pagar, voltar para pendente ou estornar). */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminSession("affiliates.write");
  if (!admin) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dados inválidos." }, { status: 400 });
  }
  const { id } = await params;
  const now = new Date();
  try {
    const commission = await prisma.partnerCommission.update({
      where: { id },
      data: {
        status: parsed.data.status,
        paidAt: parsed.data.status === "paid" ? now : null,
        reversedAt: parsed.data.status === "reversed" ? now : null,
        ...(parsed.data.notes ? { notes: parsed.data.notes } : {}),
      },
      select: { id: true, partnerId: true, amountCents: true },
    });
    await recordAdminAction({
      adminEmail: admin.email,
      action: "partner_commission_updated",
      targetType: "partner_commission",
      targetId: commission.id,
      summary: `Comissão ${parsed.data.status} (${commission.amountCents} centavos).`,
    });
    return NextResponse.json({ commission }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
    if (code === "P2025") return NextResponse.json({ error: "Comissão não encontrada." }, { status: 404 });
    throw error;
  }
}
