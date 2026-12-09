import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { recordAdminAction } from "@/lib/admin-audit";
import { getAdminSession } from "@/lib/admin-auth";
import { hotmartProvider } from "@/lib/hotmart";
import { prisma } from "@/lib/prisma";

const linkSubscription = z.object({ email: z.string().trim().toLowerCase().email().max(254) });

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const admin = await getAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }
  const link = linkSubscription.safeParse(await request.json().catch(() => null));
  if (!link.success) {
    return NextResponse.json({ error: "Informe o e-mail cadastrado no Clube." }, { status: 400 });
  }
  const { email } = link.data;
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) {
    return NextResponse.json({ error: "Conta não encontrada para esse e-mail." }, { status: 404 });
  }
  const { id } = await context.params;
  const updated = await prisma.billingSubscription.updateMany({
    where: { id, provider: hotmartProvider },
    data: { email },
  });
  if (!updated.count) {
    return NextResponse.json({ error: "Assinatura não encontrada." }, { status: 404 });
  }
  await recordAdminAction({
    adminEmail: admin.email,
    action: "subscription_linked",
    targetType: "subscription",
    targetId: id,
    summary: `Vinculou a assinatura ao e-mail ${email}.`,
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const admin = await getAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }
  const { id } = await context.params;
  const subscription = await prisma.billingSubscription.findUnique({
    where: { id },
    select: { email: true, provider: true },
  });
  if (!subscription || subscription.provider !== hotmartProvider) {
    return NextResponse.json({ error: "Assinatura não encontrada." }, { status: 404 });
  }
  await prisma.billingSubscription.update({
    where: { id },
    data: { email: null },
  });
  await recordAdminAction({
    adminEmail: admin.email,
    action: "subscription_unlinked",
    targetType: "subscription",
    targetId: id,
    summary: `Desvinculou a assinatura${subscription.email ? ` do e-mail ${subscription.email}` : ""}.`,
  });
  return NextResponse.json({ ok: true });
}
