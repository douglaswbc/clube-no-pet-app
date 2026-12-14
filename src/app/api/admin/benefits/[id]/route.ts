import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { recordAdminAction } from "@/lib/admin-audit";
import { benefitSchema } from "@/lib/partner-schemas";

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const admin = await getAdminSession("benefits.write");
  if (!admin) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const { id } = await context.params;
  const parsed = benefitSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dados inválidos." }, { status: 400 });
  const d = parsed.data;
  try {
    const benefit = await prisma.benefit.update({
      where: { id },
      data: {
        partnerId: d.partnerId,
        title: d.title,
        description: d.description || "",
        imageUrl: d.imageUrl || "",
        rules: d.rules || "",
        benefitType: d.benefitType,
        discountPercent: d.discountPercent ?? null,
        discountValueCents: d.discountValueCents ?? null,
        promoCode: d.promoCode || "",
        eligiblePlans: d.eligiblePlans || "all",
        city: d.city || "",
        state: (d.state || "").toUpperCase(),
        startsAt: d.startsAt ? new Date(d.startsAt) : null,
        endsAt: d.endsAt ? new Date(d.endsAt) : null,
        quantityTotal: d.quantityTotal ?? null,
        limitPerUser: d.limitPerUser || 1,
        status: d.status,
      },
    });
    await recordAdminAction({ adminEmail: admin.email, action: "benefit_updated", targetType: "benefit", targetId: id, summary: "Benefício atualizado: " + benefit.title + " (" + benefit.status + ")" });
    return NextResponse.json({ benefit });
  } catch (e: any) {
    if (e?.code === "P2025") return NextResponse.json({ error: "Benefício não encontrado." }, { status: 404 });
    throw e;
  }
}
