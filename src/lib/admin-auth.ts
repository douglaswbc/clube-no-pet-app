import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { adminTokenHash, adminTotpCounter, decryptAdminSecret } from "@/lib/admin-mfa";
import { canAdmin, type AdminPermission, type AdminRole } from "@/lib/admin-permissions";
import { openLegacyAdminSession, getLegacyAdminSession, closeLegacyAdminSession, isLegacyAdminConfigured } from "@/lib/admin-legacy-auth";
export { secretsMatch } from "@/lib/admin-legacy-auth";

const cookieName = "clube_no_pet_admin_v2";
const durationMs = 4 * 60 * 60_000;
export interface AdminIdentity {
  email: string; role: AdminRole; kind: "legacy" | "individual";
  userId: string | null; sessionId: string | null; authenticatedAt: Date; enrolled: boolean;
}
export function isAdminConfigured() {
  return isLegacyAdminConfigured() || (process.env.ADMIN_SESSION_SECRET?.length ?? 0) >= 32;
}
export async function getAdminIdentity(): Promise<AdminIdentity | null> {
  const token = (await cookies()).get(cookieName)?.value;
  if (token) {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
    const session = await prisma.adminSession.findUnique({where:{id:adminTokenHash(token)},include:{user:true}});
    if (!session || session.revokedAt || session.expiresAt <= new Date() || !session.user.active) return null;
    return {email:session.user.email,role:session.user.role as AdminRole,kind:"individual",userId:session.userId,sessionId:session.id,authenticatedAt:session.authenticatedAt,enrolled:session.mfaVerified && Boolean(session.user.totpSecret)};
  }
  const legacy = await getLegacyAdminSession();
  return legacy ? {...legacy,role:"superadmin",kind:"legacy",userId:null,sessionId:null,enrolled:true} : null;
}
export async function getAdminSession(permission?: AdminPermission, recent = false) {
  const session = await getAdminIdentity();
  if (!session?.enrolled || (permission && !canAdmin(session.role,permission))) return null;
  const sensitive = recent || permission?.endsWith(".write") || permission?.endsWith(".export");
  if (sensitive && Date.now()-session.authenticatedAt.getTime() > 15*60_000) return null;
  return session;
}
export async function openAdminSession(email: string, password: string, factor = "") {
  email = email.trim().toLowerCase();
  const jar = await cookies();
  if (await openLegacyAdminSession(email,password)) {
    const old = jar.get(cookieName)?.value;
    if (old) await prisma.adminSession.updateMany({where:{id:adminTokenHash(old)},data:{revokedAt:new Date()}});
    jar.delete(cookieName);
    return "authenticated" as const;
  }
  const user = await prisma.adminUser.findUnique({where:{email}});
  if (!user?.active || !(await verifyPassword(password,user.passwordHash))) return false;
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const sessionId = adminTokenHash(token);
  const previousToken = jar.get(cookieName)?.value;
  const authenticated = await prisma.$transaction(async tx => {
    const current = await tx.adminUser.findUnique({where:{id:user.id}});
    if (!current?.active || current.passwordHash !== user.passwordHash || current.totpSecret !== user.totpSecret) return false;
    if (current.totpSecret) {
      const counter = adminTotpCounter(decryptAdminSecret(current.totpSecret),factor,current.lastTotpCounter);
      if (counter !== null) {
        const updated = await tx.adminUser.updateMany({where:{id:current.id,lastTotpCounter:current.lastTotpCounter},data:{lastTotpCounter:counter}});
        if (!updated.count) return false;
      } else {
        const used = await tx.adminRecoveryCode.updateMany({where:{userId:current.id,codeHash:adminTokenHash(factor.trim().toLowerCase()),usedAt:null},data:{usedAt:now}});
        if (!used.count) return false;
        await tx.adminAuditLog.create({data:{adminEmail:email,action:"admin_recovery_used",targetType:"admin",targetId:current.id,summary:"Utilizou um código de recuperação de uso único."}});
      }
    }
    if (previousToken) await tx.adminSession.updateMany({where:{id:adminTokenHash(previousToken)},data:{revokedAt:now}});
    await tx.adminSession.create({data:{id:sessionId,userId:current.id,mfaVerified:Boolean(current.totpSecret),authenticatedAt:now,expiresAt:new Date(now.getTime()+(current.totpSecret?durationMs:10*60_000))}});
    return true;
  });
  if (!authenticated) return false;
  await closeLegacyAdminSession();
  jar.set(cookieName,token,{httpOnly:true,secure:process.env.NODE_ENV === "production",sameSite:"strict",path:"/",maxAge:user.totpSecret?durationMs/1000:600});
  return user.totpSecret ? "authenticated" as const : "enroll" as const;
}
export async function closeAdminSession() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token) await prisma.adminSession.updateMany({where:{id:adminTokenHash(token)},data:{revokedAt:new Date()}});
  jar.delete(cookieName);
  await closeLegacyAdminSession();
}
