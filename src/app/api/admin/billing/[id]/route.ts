import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { recordAdminAction } from "@/lib/admin-audit";
import { getAdminSession } from "@/lib/admin-auth";
import { hotmartProvider } from "@/lib/hotmart";
import { prisma } from "@/lib/prisma";
import { getMembership } from "@/lib/membership";
import { adminPagination } from "@/lib/admin-pagination";

const reason = z.string().trim().min(10).max(300);
const linkSubscription = z.object({ email: z.string().trim().toLowerCase().email().max(254), reason });

export async function GET(request: NextRequest, context: {params:Promise<{id:string}>}) {
  if (!(await getAdminSession("billing.read"))) return NextResponse.json({error:"Acesso não autorizado."},{status:403});
  const {id}=await context.params;
  const subscription=await prisma.billingSubscription.findUnique({where:{id}});
  if (!subscription) return NextResponse.json({error:"Assinatura não encontrada."},{status:404});
  const user=subscription.email?await prisma.user.findUnique({where:{email:subscription.email},select:{email:true,accessOverride:true,legacyMember:true}}):null;
  const membership=user?await getMembership(user.email,user.accessOverride,user.legacyMember):null;
  const result=await prisma.$transaction(async tx=>{
    const pagination=adminPagination(await tx.billingEvent.count({where:{subscriptionId:id}}),request.nextUrl.searchParams.get("page"));
    const events=await tx.billingEvent.findMany({where:{subscriptionId:id},orderBy:[{receivedAt:"desc"},{id:"desc"}],skip:(pagination.page-1)*pagination.pageSize,take:pagination.pageSize,select:{id:true,type:true,eventAt:true,receivedAt:true}});
    return {...pagination,events};
  });
  return NextResponse.json({subscription,membership,...result},{headers:{"Cache-Control":"private, no-store"}});
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const admin = await getAdminSession("billing.write");
  if (!admin) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }
  const link = linkSubscription.safeParse(await request.json().catch(() => null));
  if (!link.success) {
    return NextResponse.json({ error: "Informe o e-mail cadastrado e uma justificativa de 10 a 300 caracteres." }, { status: 400 });
  }
  const { email } = link.data;
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) {
    return NextResponse.json({ error: "Conta não encontrada para esse e-mail." }, { status: 404 });
  }
  const { id } = await context.params;
  const updated = await prisma.$transaction(async tx=>{
    const updated = await tx.billingSubscription.updateMany({
    where: { id, provider: hotmartProvider },
    data: { email },
    });
    if(updated.count) await tx.adminAuditLog.create({data:{adminEmail:admin.email,action:"subscription_linked",targetType:"subscription",targetId:id,summary:`Alterou o vínculo da assinatura para uma conta existente. Motivo: ${link.data.reason}`}});
    return updated;
  });
  if (!updated.count) {
    return NextResponse.json({ error: "Assinatura não encontrada." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const admin = await getAdminSession("billing.write");
  if (!admin) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }
  const { id } = await context.params;
  const parsed=z.object({reason}).safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return NextResponse.json({error:"Informe uma justificativa de 10 a 300 caracteres."},{status:400});
  const subscription = await prisma.billingSubscription.findUnique({
    where: { id },
    select: { email: true, provider: true },
  });
  if (!subscription || subscription.provider !== hotmartProvider) {
    return NextResponse.json({ error: "Assinatura não encontrada." }, { status: 404 });
  }
  await prisma.$transaction(async tx=>{
    await tx.billingSubscription.update({
    where: { id },
    data: { email: null },
    });
    await tx.adminAuditLog.create({data:{
    adminEmail: admin.email,
    action: "subscription_unlinked",
    targetType: "subscription",
    targetId: id,
    summary: `Desvinculou a assinatura. Motivo: ${parsed.data.reason}`,
    }});
  });
  return NextResponse.json({ ok: true });
}
