import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { recordAdminAction } from "@/lib/admin-audit";
import { z } from "zod";

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).min(2).max(120),
  description: z.string().trim().max(1000).default(""),
  kind: z.enum(["physical","digital","service"]).default("physical"),
  status: z.enum(["draft","active","archived"]).default("draft"),
  priceCents: z.coerce.number().int().min(0).max(100000000),
  compareAtCents: z.union([z.literal(""), z.coerce.number().int().min(0).max(100000000)]).optional(),
  notes: z.string().trim().max(1000).default(""),
});

export async function GET() {
  if (!(await getAdminSession("products.read"))) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const products = await prisma.product.findMany({ orderBy: [{ createdAt: "desc" }] });
  return NextResponse.json({ products }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: NextRequest) {
  const admin = await getAdminSession("products.write");
  if (!admin) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dados inválidos." }, { status: 400 });
  const data = parsed.data;
  const existing = await prisma.product.findUnique({ where: { slug: data.slug } });
  if (existing) return NextResponse.json({ product: existing, existing: true }, { headers: { "Cache-Control": "private, no-store" } });
  const product = await prisma.product.create({ data: { ...data, compareAtCents: data.compareAtCents === "" || data.compareAtCents === undefined ? null : Number(data.compareAtCents) } });
  await recordAdminAction({ adminEmail: admin.email, action: "product_created", targetType: "product", targetId: product.id, summary: "Criou produto " + product.name + " (rascunho/controle)." });
  return NextResponse.json({ product }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
}
