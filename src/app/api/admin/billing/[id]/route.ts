import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/admin-auth";
import { hotmartProvider } from "@/lib/hotmart";
import { prisma } from "@/lib/prisma";

const linkSubscription = z.object({ email: z.string().trim().toLowerCase().email().max(254) });

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }
  const link = linkSubscription.safeParse(await request.json().catch(() => null));
  if (!link.success) {
    return NextResponse.json({ error: "Informe o e-mail cadastrado no Clube." }, { status: 400 });
  }
  const { email } = link.data;
  if (!(await prisma.user.findUnique({ where: { email }, select: { id: true } }))) {
    return NextResponse.json({ error: "Conta não encontrada para esse e-mail." }, { status: 404 });
  }
  const { id } = await context.params;
  const updated = await prisma.billingSubscription.updateMany({ where: { id, provider: hotmartProvider }, data: { email } });
  return updated.count
    ? NextResponse.json({ ok: true })
    : NextResponse.json({ error: "Assinatura não encontrada." }, { status: 404 });
}
