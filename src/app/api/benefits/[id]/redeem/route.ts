import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getMembership } from "@/lib/membership";
import { getUserEntitlements } from "@/lib/entitlements";
import { redeemBenefitForUser } from "@/lib/benefit-redemption";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  const { id } = await context.params;
  const dbUser = await prisma.user.findUnique({ where: { id: user.id }, select: { email: true, accessOverride: true, legacyMember: true } });
  const access = dbUser ? await getMembership(dbUser.email, dbUser.accessOverride, dbUser.legacyMember) : { allowed: false };
  if (!access.allowed || !dbUser) return NextResponse.json({ error: "Sua conta precisa estar ativa para resgatar benefícios." }, { status: 403, headers: { "Cache-Control": "private, no-store" } });

  const entitlements = await getUserEntitlements({ id: user.id, email: dbUser.email, legacyMember: dbUser.legacyMember });
  const result = await redeemBenefitForUser(user.id, id, entitlements.plan.slug);

  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status, headers: { "Cache-Control": "private, no-store" } });
  return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
}
