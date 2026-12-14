import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import QRCode from "qrcode";
import { getAdminIdentity, getAdminSession } from "@/lib/admin-auth";
import { adminRoles } from "@/lib/admin-permissions";
import { adminTokenHash, adminTotpCounter, decryptAdminSecret, encryptAdminSecret, newAdminRecoveryCodes, newAdminTotp } from "@/lib/admin-mfa";
import { hashPassword, verifyPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";

const password = z.string().min(12).max(128);
const reason = z.string().trim().min(10).max(300);
const bodySchema = z.discriminatedUnion("action",[
  z.object({action:z.literal("startEnrollment")}),
  z.object({action:z.literal("finishEnrollment"),factor:z.string().regex(/^\d{6}$/),password}),
  z.object({action:z.literal("create"),name:z.string().trim().min(2).max(100),email:z.string().trim().toLowerCase().email().max(254),role:z.enum(adminRoles),password,reason}),
  z.object({action:z.literal("update"),id:z.string().max(100),role:z.enum(adminRoles),active:z.boolean(),reason}),
  z.object({action:z.literal("resetFactor"),id:z.string().max(100),password,reason}),
  z.object({action:z.literal("recoveryCodes")}),
  z.object({action:z.literal("password"),currentPassword:password,password}),
  z.object({action:z.literal("revokeSessions")}),
]);
const json = (value: unknown, status = 200) => NextResponse.json(value,{status,headers:{"Cache-Control":"private, no-store"}});

export async function GET() {
  const admin = await getAdminIdentity();
  if (!admin) return json({error:"Entre como administrador."},401);
  const canManage = admin.enrolled && admin.role === "superadmin";
  const users = canManage ? await prisma.adminUser.findMany({orderBy:{createdAt:"asc"},select:{id:true,email:true,name:true,role:true,active:true,totpSecret:true,createdAt:true}}) : [];
  return json({
    account:{email:admin.email,role:admin.role,kind:admin.kind,enrolled:admin.enrolled,authenticatedAt:admin.authenticatedAt},canManage,
    users:users.map(({totpSecret,...user})=>({...user,mfaEnabled:Boolean(totpSecret)})),
    legacyEnabled: process.env.ADMIN_LEGACY_LOGIN_ENABLED !== "false",
  });
}

export async function POST(request: NextRequest) {
  const identity = await getAdminIdentity();
  if (!identity) return json({error:"Entre como administrador."},401);
  const limit = rateLimit(`admin-security:${identity.userId ?? identity.email}`,15,15*60_000);
  if (!limit.allowed) return json({error:"Aguarde alguns minutos antes de tentar novamente."},429);
  const parsed = bodySchema.safeParse(await request.json().catch(()=>null));
  if (!parsed.success) return json({error:"Confira os dados. Use senha de 12 a 128 caracteres e justificativa de 10 a 300 caracteres quando solicitada."},400);
  const body = parsed.data;
  if (body.action === "startEnrollment" || body.action === "finishEnrollment") {
    if (identity.enrolled || !identity.userId || !identity.sessionId) return json({error:"O cadastro de segundo fator não está disponível nesta sessão."},403);
    const user = await prisma.adminUser.findUnique({where:{id:identity.userId}});
    if (!user?.active || user.totpSecret) return json({error:"A conta mudou. Entre novamente."},409);
    if (body.action === "startEnrollment") {
      const setup = newAdminTotp(user.email);
      await prisma.adminUser.update({where:{id:user.id},data:{pendingTotpSecret:encryptAdminSecret(setup.secret)}});
      return json({secret:setup.secret,qr:await QRCode.toDataURL(setup.uri,{width:240,margin:2})});
    }
    if (!user.pendingTotpSecret) return json({error:"Inicie a configuração do aplicativo autenticador."},400);
    const counter = adminTotpCounter(decryptAdminSecret(user.pendingTotpSecret),body.factor,-1);
    if (counter === null) return json({error:"Código inválido ou expirado."},400);
    if (await verifyPassword(body.password,user.passwordHash)) return json({error:"Escolha uma senha pessoal diferente da senha provisória."},400);
    const passwordHash = await hashPassword(body.password);
    const codes = newAdminRecoveryCodes();
    const now = new Date();
    const completed = await prisma.$transaction(async tx=>{
      const updated = await tx.adminUser.updateMany({where:{id:user.id,active:true,totpSecret:null,pendingTotpSecret:user.pendingTotpSecret},data:{totpSecret:user.pendingTotpSecret,pendingTotpSecret:null,lastTotpCounter:counter,passwordHash}});
      if (!updated.count) return false;
      await tx.adminRecoveryCode.createMany({data:codes.map(code=>({userId:user.id,codeHash:adminTokenHash(code)}))});
      await tx.adminSession.updateMany({where:{userId:user.id,id:{not:identity.sessionId!}},data:{revokedAt:now}});
      await tx.adminSession.update({where:{id:identity.sessionId!},data:{mfaVerified:true,authenticatedAt:now,expiresAt:new Date(now.getTime()+4*60*60_000)}});
      await tx.adminAuditLog.create({data:{adminEmail:user.email,action:"admin_mfa_enrolled",targetType:"admin",targetId:user.id,summary:"Ativou TOTP e definiu senha pessoal."}});
      return true;
    });
    if (!completed) return json({error:"A configuração mudou. Entre novamente."},409);
    const jar = await cookies();
    const token = jar.get("clube_no_pet_admin_v2")?.value;
    if (token) jar.set("clube_no_pet_admin_v2",token,{httpOnly:true,secure:process.env.NODE_ENV === "production",sameSite:"strict",path:"/",maxAge:4*60*60});
    return json({ok:true,recoveryCodes:codes});
  }
  const manage = ["create","update","resetFactor"].includes(body.action);
  const admin = await getAdminSession(manage?"security.write":undefined,true);
  if (!admin) return json({error:"Esta ação exige permissão e autenticação nos últimos 15 minutos. Confirme sua identidade em Segurança."},403);
  try {
    if (body.action === "create") {
      if (body.email === process.env.ADMIN_EMAIL?.trim().toLowerCase()) return json({error:"Use um e-mail distinto do acesso administrativo legado."},400);
      const passwordHash = await hashPassword(body.password);
      await prisma.$transaction(async tx=>{
        const user = await tx.adminUser.create({data:{email:body.email,name:body.name,role:body.role,passwordHash}});
        await tx.adminAuditLog.create({data:{adminEmail:admin.email,action:"admin_created",targetType:"admin",targetId:user.id,summary:`Criou administrador com perfil ${body.role}. Motivo: ${body.reason}`}});
      });
    } else if (body.action === "update" || body.action === "resetFactor") {
      if (body.id === admin.userId) return json({error:"Peça a outro superadministrador para alterar seu perfil ou redefinir seu fator."},400);
      const newHash = body.action === "resetFactor" ? await hashPassword(body.password) : null;
      const changed = await prisma.$transaction(async tx=>{
        const user = await tx.adminUser.findUnique({where:{id:body.id}});
        if (!user) return "missing";
        if (user.role === "superadmin" && user.active && user.totpSecret && (body.action === "resetFactor" || body.role !== "superadmin" || !body.active)) {
          if (!await tx.adminUser.count({where:{id:{not:user.id},role:"superadmin",active:true,totpSecret:{not:null}}})) return "last";
        }
        await tx.adminUser.update({where:{id:user.id},data:body.action === "update"?{role:body.role,active:body.active}:{passwordHash:newHash!,totpSecret:null,pendingTotpSecret:null,lastTotpCounter:-1}});
        await tx.adminSession.updateMany({where:{userId:user.id,revokedAt:null},data:{revokedAt:new Date()}});
        if (body.action === "resetFactor") await tx.adminRecoveryCode.updateMany({where:{userId:user.id,usedAt:null},data:{usedAt:new Date()}});
        await tx.adminAuditLog.create({data:{adminEmail:admin.email,action:body.action === "update"?"admin_permissions_changed":"admin_mfa_reset",targetType:"admin",targetId:user.id,summary:`${body.action === "update"?`Perfil ${user.role} → ${body.role}, ativo ${body.active}`:"Redefiniu credenciais e exigiu nova configuração de TOTP"}. Motivo: ${body.reason}`}});
        return "ok";
      });
      if (changed !== "ok") return json({error:changed === "last"?"Preserve ao menos um superadministrador ativo com TOTP validado.":"Administrador não encontrado."},changed === "last"?409:404);
    } else {
      if (!admin.userId || !admin.sessionId) return json({error:"Esta ação requer uma conta administrativa individual."},400);
      if (body.action === "password") {
        const user = await prisma.adminUser.findUnique({where:{id:admin.userId}});
        if (!user || !(await verifyPassword(body.currentPassword,user.passwordHash))) return json({error:"Senha atual inválida."},400);
        const passwordHash = await hashPassword(body.password);
        await prisma.$transaction(async tx=>{
          await tx.adminUser.update({where:{id:user.id},data:{passwordHash}});
          await tx.adminSession.updateMany({where:{userId:user.id,id:{not:admin.sessionId!},revokedAt:null},data:{revokedAt:new Date()}});
          await tx.adminAuditLog.create({data:{adminEmail:admin.email,action:"admin_password_changed",targetType:"admin",targetId:user.id,summary:"Alterou a senha pessoal e encerrou as outras sessões."}});
        });
      } else if (body.action === "recoveryCodes") {
        const codes = newAdminRecoveryCodes();
        await prisma.$transaction(async tx=>{
          await tx.adminRecoveryCode.updateMany({where:{userId:admin.userId!,usedAt:null},data:{usedAt:new Date()}});
          await tx.adminRecoveryCode.createMany({data:codes.map(code=>({userId:admin.userId!,codeHash:adminTokenHash(code)}))});
          await tx.adminAuditLog.create({data:{adminEmail:admin.email,action:"admin_recovery_rotated",targetType:"admin",targetId:admin.userId!,summary:"Substituiu os códigos de recuperação."}});
        });
        return json({ok:true,recoveryCodes:codes});
      } else if (body.action === "revokeSessions") {
        await prisma.$transaction(async tx=>{
          await tx.adminSession.updateMany({where:{userId:admin.userId!,id:{not:admin.sessionId!},revokedAt:null},data:{revokedAt:new Date()}});
          await tx.adminAuditLog.create({data:{adminEmail:admin.email,action:"admin_sessions_revoked",targetType:"admin",targetId:admin.userId!,summary:"Encerrou as outras sessões administrativas."}});
        });
      }
    }
    return json({ok:true});
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && error.code === "P2002") return json({error:"Já existe uma conta com esse e-mail."},409);
    return json({error:"Não foi possível concluir a operação. Nenhuma credencial é exibida neste erro."},500);
  }
}
