import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const city = (searchParams.get("city") || "").trim();
  const category = (searchParams.get("category") || "").trim();
  const now = new Date();
  const benefits = await prisma.benefit.findMany({
    where: {
      status: "active",
      partner: { status: "active" },
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
      ],
      ...(city ? { OR: [{ city: { contains: city } }, { city: "" }, { partner: { city: { contains: city } } }] } : {}),
      ...(category ? { partner: { category: { contains: category } } } : {}),
    },
    orderBy: [{ updatedAt: "desc" }],
    include: { partner: { select: { name: true, category: true, city: true, state: true, website: true, whatsapp: true, phone: true, openingHours: true, description: true } } },
    take: 100,
  });
  const safe = benefits.map((b) => ({
    id: b.id, title: b.title, description: b.description, rules: b.rules, benefitType: b.benefitType,
    discountPercent: b.discountPercent, discountValueCents: b.discountValueCents, promoCode: b.promoCode,
    eligiblePlans: b.eligiblePlans, city: b.city || b.partner.city, state: b.state || b.partner.state,
    startsAt: b.startsAt, endsAt: b.endsAt, quantityTotal: b.quantityTotal, quantityUsed: b.quantityUsed,
    limitPerUser: b.limitPerUser,
    partner: b.partner,
  }));
  return NextResponse.json({ benefits: safe }, { headers: { "Cache-Control": "private, no-store" } });
}
