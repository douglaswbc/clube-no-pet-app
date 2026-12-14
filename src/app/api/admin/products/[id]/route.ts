import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { recordAdminAction } from "@/lib/admin-audit";

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const admin = await getAdminSession("products.write");
  if (!admin) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const { id } = await context.params;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  const data: Record<string, unknown> = {};
  for (const key of ["name","description","kind","status","notes","slug","currency"]) if (typeof body[key] === "string") data[key] = (body[key] as string).trim();
  if (body.priceCents !== undefined) data.priceCents = Number(body.priceCents);
  if (body.compareAtCents === null || body.compareAtCents === "") data.compareAtCents = null;
  else if (body.compareAtCents !== undefined) data.compareAtCents = Number(body.compareAtCents);
  const product = await prisma.product.update({ where: { id }, data }).catch(() => null);
  if (!product) return NextResponse.json({ error: "Produto não encontrado." }, { status: 404 });
  await recordAdminAction({ adminEmail: admin.email, action: "product_updated", targetType: "product", targetId: id, summary: "Atualizou produto " + product.name + "." });
  return NextResponse.json({ product }, { headers: { "Cache-Control": "private, no-store" } });
}
