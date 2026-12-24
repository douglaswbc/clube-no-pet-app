import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { recordAdminAction } from "@/lib/admin-audit";
import { benefitSchema } from "@/lib/partner-schemas";

export async function GET(request: NextRequest) {
  const admin = await getAdminSession("benefits.read");
  if (!admin) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim();
  const status = (searchParams.get("status") || "").trim();
  const partnerId = (searchParams.get("partnerId") || "").trim();
  const where: any = {};
  if (status) where.status = status;
  if (partnerId) where.partnerId = partnerId;
  if (q) where.OR = [{ title: { contains: q } }, { description: { contains: q } }, { promoCode: { contains: q } }, { partner: { name: { contains: q } } }];
  const page = Math.max(1, Number(searchParams.get("page") || 1) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(searchParams.get("pageSize") || 20) || 20));
  const [items, total, partners, plans] = await Promise.all([
    prisma.benefit.findMany({ where, orderBy: [{ updatedAt: "desc" }], skip: (page - 1) * pageSize, take: pageSize, include: { partner: { select: { id: true, name: true, status: true, city: true, category: true } }, _count: { select: { redemptions: true } } } }),
    prisma.benefit.count({ where }),
    prisma.partner.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, status: true } }),
    prisma.plan.findMany({ where: { status: "active" }, orderBy: { sortOrder: "asc" }, select: { id: true, slug: true, name: true } }),
  ]);
  return NextResponse.json(
    { items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)), partners, plans },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: NextRequest) {
  const admin = await getAdminSession("benefits.write");
  if (!admin) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const parsed = benefitSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dados inválidos." }, { status: 400 });
  const d = parsed.data;
  const partner = await prisma.partner.findUnique({ where: { id: d.partnerId }, select: { id: true } });
  if (!partner) return NextResponse.json({ error: "Parceiro não encontrado." }, { status: 404 });
  const benefit = await prisma.benefit.create({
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
  await recordAdminAction({ adminEmail: admin.email, action: "benefit_created", targetType: "benefit", targetId: benefit.id, summary: "Benefício criado: " + benefit.title });
  return NextResponse.json({ benefit }, { status: 201 });
}
