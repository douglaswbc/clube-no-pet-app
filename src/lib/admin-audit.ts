import { prisma } from "@/lib/prisma";

export interface AdminAuditInput {
  adminEmail: string;
  action: string;
  targetType: string;
  targetId?: string;
  summary?: string;
}

/**
 * Registra uma ação administrativa. Falhas de auditoria não podem derrubar
 * a operação principal, por isso são apenas registradas no console.
 */
export async function recordAdminAction({
  adminEmail,
  action,
  targetType,
  targetId = "",
  summary = "",
}: AdminAuditInput) {
  try {
    await prisma.adminAuditLog.create({
      data: {
        adminEmail,
        action,
        targetType,
        targetId: targetId.slice(0, 191),
        summary: summary.slice(0, 500),
      },
    });
  } catch (error) {
    console.error("Falha ao registrar auditoria administrativa.", error);
  }
}
