import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { recordAdminAction } from "@/lib/admin-audit";
import { partnerSchema } from "@/lib/partner-schemas";
import { normalizeReferralCode, slugify } from "@/lib/partner-ref";

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const admin = await getAdminSession("partners.write");
  if (!admin) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const { id } = await context.params;
  const parsed = partnerSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dados inválidos." }, { status: 400 });
  const data = parsed.data;
  try {
    const partner = await prisma.partner.update({
      where: { id },
      data: {
        name: data.name,
        slug: slugify(data.slug || data.name),
        legalName: data.legalName || "",
        cnpj: data.cnpj || "",
        category: data.category || "",
        logoUrl: data.logoUrl || "",
        description: data.description || "",
        city: data.city || "",
        state: (data.state || "").toUpperCase(),
        address: data.address || "",
        phone: data.phone || "",
        whatsapp: data.whatsapp || "",
        website: data.website || "",
        instagram: data.instagram || "",
        openingHours: data.openingHours || "",
        status: data.status,
        startedAt: data.startedAt ? new Date(data.startedAt) : null,
        contactName: data.contactName || "",
        internalNotes: data.internalNotes || "",
        ...(data.referralCode ? { referralCode: normalizeReferralCode(data.referralCode) } : {}),
        ownerUserId: data.ownerUserId || null,
      },
    });
    await recordAdminAction({ adminEmail: admin.email, action: "partner_updated", targetType: "partner", targetId: id, summary: "Parceiro atualizado: " + partner.name + " (" + partner.status + ")" });
    return NextResponse.json({ partner });
  } catch (e: any) {
    if (e?.code === "P2025") return NextResponse.json({ error: "Parceiro não encontrado." }, { status: 404 });
    if (e?.code === "P2002") return NextResponse.json({ error: "Slug ou código de indicação já existe." }, { status: 409 });
    throw e;
  }
}
