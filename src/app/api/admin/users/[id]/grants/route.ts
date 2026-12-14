import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
const reason = z.string().trim().min(10).max(300);
const schema = z.discriminatedUnion("action",[
  z.object({action:z.literal("grant"),planId:z.string().min(1).max(100),expiresAt:z.iso.datetime({offset:true}),reason}),
  z.object({action:z.literal("revoke"),id:z.string().min(1).max(100),reason}),
]);
export async function GET(_request: NextRequest, context: {params:Promise<{id:string}>}) {
  if (!(await getAdminSession("users.read"))) return NextResponse.json({error:"Acesso administrativo não autorizado."},{status:403});
  const {id} = await context.params;
  if (!await prisma.user.count({where:{id}})) return NextResponse.json({error:"Conta não encontrada."},{status:404});
  const grants = await prisma.planGrant.findMany({where:{userId:id},orderBy:{createdAt:"desc"},take:30,select:{id:true,expiresAt:true,revokedAt:true,createdAt:true,plan:{select:{name:true}},reason:true}});
  const plans = await prisma.plan.findMany({where:{status:"active",isDefault:false},orderBy:{sortOrder:"asc"},select:{id:true,name:true}});
  return NextResponse.json({grants,plans},{headers:{"Cache-Control":"private, no-store"}});
}
export async function POST(request: NextRequest, context: {params:Promise<{id:string}>}) {
  const admin = await getAdminSession("users.write");
  if (!admin) return NextResponse.json({error:"Confirme sua identidade em Segurança e confira suas permissões."},{status:403});
  const {id} = await context.params;
  const parsed = schema.safeParse(await request.json().catch(()=>null));
  if (!parsed.success) return NextResponse.json({error:"Confira o plano, a validade e a justificativa de 10 a 300 caracteres."},{status:400});
  const body = parsed.data;
  const now = new Date();
  if (body.action === "grant" && (new Date(body.expiresAt)<=now || new Date(body.expiresAt).getTime()>now.getTime()+366*86_400_000)) return NextResponse.json({error:"Use uma validade futura de até 366 dias."},{status:400});
  const result = await prisma.$transaction(async tx=>{
    if (!await tx.user.count({where:{id}})) return false;
    if (body.action === "grant") {
      if (!await tx.plan.count({where:{id:body.planId,status:"active",isDefault:false}})) return false;
      await tx.planGrant.create({data:{userId:id,planId:body.planId,expiresAt:new Date(body.expiresAt),reason:body.reason,grantedBy:admin.email}});
    } else {
      const changed = await tx.planGrant.updateMany({where:{id:body.id,userId:id,revokedAt:null},data:{revokedAt:now}});
      if (!changed.count) return false;
    }
    await tx.adminAuditLog.create({data:{adminEmail:admin.email,action:body.action === "grant"?"plan_granted":"plan_grant_revoked",targetType:"user",targetId:id,summary:`${body.action === "grant"?"Concedeu acesso promocional até "+body.expiresAt:"Revogou acesso promocional"}. Motivo: ${body.reason}`}});
    return true;
  });
  return NextResponse.json(result?{ok:true}:{error:"Conta, plano ou concessão indisponível."},{status:result?200:409});
}
