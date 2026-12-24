import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/admin-auth";
import { recordAdminAction } from "@/lib/admin-audit";
import { prisma } from "@/lib/prisma";

const campaignSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2, "Informe o nome da campanha.").max(120),
  slug: z
    .string()
    .trim()
    .min(2, "Informe o identificador da campanha.")
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Use apenas letras minúsculas, números e hífen."),
  kind: z.enum(["affiliate", "partner", "user_referral", "campaign"]).default("campaign"),
  source: z.string().trim().max(80).optional(),
  medium: z.string().trim().max(80).optional(),
  status: z.enum(["draft", "active", "paused", "archived"]).default("draft"),
  partnerId: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export async function GET(request: NextRequest) {
  const admin = await getAdminSession("affiliates.read");
  if (!admin) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim();
  const status = (searchParams.get("status") || "").trim();
  const kind = (searchParams.get("kind") || "").trim();
  const partnerId = (searchParams.get("partnerId") || "").trim();
  const where: Record<string, unknown> = {};
  if (status) where.status = status;
  if (kind) where.kind = kind;
  if (partnerId) where.partnerId = partnerId;
  if (q) {
    where.OR = [
      { name: { contains: q } },
      { slug: { contains: q } },
      { source: { contains: q } },
    ];
  }

  const campaigns = await prisma.campaign.findMany({
    where,
    orderBy: [{ updatedAt: "desc" }],
    include: {
      partner: { select: { id: true, name: true } },
      _count: { select: { leads: true } },
    },
    take: 200,
  });

  return NextResponse.json(
    { items: campaigns },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(request: NextRequest) {
  const admin = await getAdminSession("affiliates.write");
  if (!admin) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });

  const parsed = campaignSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dados inválidos." }, { status: 400 });
  }
  const data = parsed.data;

  if (data.partnerId) {
    const partner = await prisma.partner.findUnique({ where: { id: data.partnerId }, select: { id: true } });
    if (!partner) return NextResponse.json({ error: "Parceiro informado não existe." }, { status: 400 });
  }

  try {
    const campaign = await prisma.campaign.create({
      data: {
        name: data.name,
        slug: data.slug,
        kind: data.kind,
        source: data.source || "",
        medium: data.medium || "",
        status: data.status,
        partnerId: data.partnerId || null,
        notes: data.notes || "",
      },
    });
    await recordAdminAction({
      adminEmail: admin.email,
      action: "campaign_created",
      targetType: "campaign",
      targetId: campaign.id,
      summary: "Campanha criada: " + campaign.name,
    });
    return NextResponse.json({ campaign }, { status: 201 });
  } catch (error: unknown) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "Já existe uma campanha com este identificador." }, { status: 409 });
    }
    throw error;
  }
}

export async function PATCH(request: NextRequest) {
  const admin = await getAdminSession("affiliates.write");
  if (!admin) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });

  const parsed = campaignSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !parsed.data.id) {
    return NextResponse.json({ error: parsed.success ? "Campanha não informada." : parsed.error.issues[0]?.message || "Dados inválidos." }, { status: 400 });
  }
  const data = parsed.data;

  if (data.partnerId) {
    const partner = await prisma.partner.findUnique({ where: { id: data.partnerId }, select: { id: true } });
    if (!partner) return NextResponse.json({ error: "Parceiro informado não existe." }, { status: 400 });
  }

  try {
    const campaign = await prisma.campaign.update({
      where: { id: data.id },
      data: {
        name: data.name,
        slug: data.slug,
        kind: data.kind,
        source: data.source || "",
        medium: data.medium || "",
        status: data.status,
        partnerId: data.partnerId || null,
        notes: data.notes || "",
      },
    });
    await recordAdminAction({
      adminEmail: admin.email,
      action: "campaign_updated",
      targetType: "campaign",
      targetId: campaign.id,
      summary: "Campanha atualizada: " + campaign.name,
    });
    return NextResponse.json({ campaign });
  } catch (error: unknown) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "Já existe uma campanha com este identificador." }, { status: 409 });
    }
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
      return NextResponse.json({ error: "Campanha não encontrada." }, { status: 404 });
    }
    throw error;
  }
}
