import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { recordAdminAction } from "@/lib/admin-audit";
import { partnerSchema } from "@/lib/partner-schemas";
import { createReferralCode, slugify, normalizeReferralCode } from "@/lib/partner-ref";

export async function GET(request: NextRequest) {
  const admin = await getAdminSession("partners.read");
  if (!admin) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim();
  const status = (searchParams.get("status") || "").trim();
  const where: any = {};
  if (status) where.status = status;
  if (q) where.OR = [{ name: { contains: q } }, { city: { contains: q } }, { category: { contains: q } }, { referralCode: { contains: q.toUpperCase() } }];
  const [items, total] = await Promise.all([
    prisma.partner.findMany({ where, orderBy: [{ updatedAt: "desc" }], include: { owner: { select: { id: true, nome: true } }, _count: { select: { benefits: true, redemptions: true, tagBatches: true, commissions: true, acquisitionLeads: true } } } }),
    prisma.partner.count({ where }),
  ]);
  return NextResponse.json({ items, total }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: NextRequest) {
  const admin = await getAdminSession("partners.write");
  if (!admin) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const parsed = partnerSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dados inválidos." }, { status: 400 });
  const data = parsed.data;
  const slugBase = slugify(data.slug || data.name);
  const slug = slugBase;
  const referralCode = normalizeReferralCode(data.referralCode) || createReferralCode();
  try {
    const partner = await prisma.partner.create({
      data: {
        slug,
        name: data.name,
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
        referralCode,
        ownerUserId: data.ownerUserId || null,
      },
    });
    await recordAdminAction({ adminEmail: admin.email, action: "partner_created", targetType: "partner", targetId: partner.id, summary: "Parceiro criado: " + partner.name });
    return NextResponse.json({ partner }, { status: 201 });
  } catch (e: any) {
    if (e?.code === "P2002") return NextResponse.json({ error: "Slug ou código de indicação já existe." }, { status: 409 });
    throw e;
  }
}
