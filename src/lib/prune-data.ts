import { prisma } from "@/lib/prisma";
import { getAttributionRetentionDays, getSightingRetentionDays } from "@/lib/legal";
import { cleanupOrphanVaccinationFiles } from "@/lib/vaccination-storage";

const day = 86_400_000;

export interface PruneResult {
  sessions: number;
  codes: number;
  adminSessions: number;
  adminRecoveryCodes: number;
  audit: number;
  runs: number;
  events: number;
  sightings: number;
  leads: number;
  notificationLogs: number;
  notifications: number;
  tagEvents: number;
  redemptions: number;
  rateLimits: number;
  billingIntents: number;
  removedFiles: number;
  keptFiles: number;
  retention: { sightingsDays: number; attributionDays: number };
}

/**
 * Expurgo de dados operacionais. É chamado pelo comando `npm run db:prune` e
 * pelo cron autenticado `/api/cron/prune`. Os prazos ficam em um único lugar
 * para que código, documentação e política de privacidade permaneçam alinhados.
 */
export async function pruneExpiredData(): Promise<PruneResult> {
  const now = Date.now();
  const sessionCutoff = new Date(now - 30 * day);
  const codeCutoff = new Date(now - 7 * day);
  const adminSessionCutoff = new Date(now - 30 * day);
  const adminRecoveryCutoff = new Date(now - 180 * day);
  const auditCutoff = new Date(now - 180 * day);
  const runCutoff = new Date(now - 90 * day);
  const billingCutoff = new Date(now - 5 * 365 * day);
  const notificationLogCutoff = new Date(now - 365 * day);
  const notificationCutoff = new Date(now - 180 * day);
  const tagEventCutoff = new Date(now - 2 * 365 * day);
  const redemptionCutoff = new Date(now - 5 * 365 * day);
  const billingIntentCutoff = new Date(now - 90 * day);
  const sightingRetentionDays = await getSightingRetentionDays();
  const sightingCutoff = new Date(now - sightingRetentionDays * day);
  const attributionRetentionDays = await getAttributionRetentionDays();
  const attributionCutoff = new Date(now - attributionRetentionDays * day);

  const [
    sessions,
    codes,
    adminSessions,
    adminRecoveryCodes,
    audit,
    runs,
    events,
    sightings,
    leads,
    notificationLogs,
    notifications,
    tagEvents,
    redemptions,
    rateLimits,
    billingIntents,
  ] = await Promise.all([
    prisma.userSession.deleteMany({
      where: {
        OR: [
          { expiresAt: { lt: sessionCutoff } },
          { revokedAt: { lt: sessionCutoff } },
        ],
      },
    }),
    prisma.accountEmailCode.deleteMany({
      where: { expiresAt: { lt: codeCutoff } },
    }),
    prisma.adminSession.deleteMany({
      where: {
        OR: [
          { expiresAt: { lt: adminSessionCutoff } },
          { revokedAt: { lt: adminSessionCutoff } },
        ],
      },
    }),
    prisma.adminRecoveryCode.deleteMany({
      where: { usedAt: { lt: adminRecoveryCutoff } },
    }),
    prisma.adminAuditLog.deleteMany({
      where: { createdAt: { lt: auditCutoff } },
    }),
    prisma.reminderRun.deleteMany({
      where: { startedAt: { lt: runCutoff } },
    }),
    prisma.billingEvent.deleteMany({
      where: { eventAt: { lt: billingCutoff } },
    }),
    prisma.petSighting.deleteMany({
      where: { createdAt: { lt: sightingCutoff } },
    }),
    prisma.acquisitionLead.deleteMany({
      where: { signupAt: { lt: attributionCutoff } },
    }),
    prisma.notificationLog.deleteMany({
      where: { createdAt: { lt: notificationLogCutoff } },
    }),
    prisma.notification.deleteMany({
      where: { createdAt: { lt: notificationCutoff } },
    }),
    prisma.tagEvent.deleteMany({
      where: { createdAt: { lt: tagEventCutoff } },
    }),
    prisma.benefitRedemption.deleteMany({
      where: { redeemedAt: { lt: redemptionCutoff } },
    }),
    prisma.rateLimitBucket.deleteMany({
      where: { resetAt: { lt: new Date(now - day) } },
    }),
    // Intenções de checkout abandonadas; as consumidas ficam com a assinatura.
    prisma.billingIntent.deleteMany({
      where: { consumedAt: null, createdAt: { lt: billingIntentCutoff } },
    }),
  ]);

  const storage = await cleanupOrphanVaccinationFiles();

  return {
    sessions: sessions.count,
    codes: codes.count,
    adminSessions: adminSessions.count,
    adminRecoveryCodes: adminRecoveryCodes.count,
    audit: audit.count,
    runs: runs.count,
    events: events.count,
    sightings: sightings.count,
    leads: leads.count,
    notificationLogs: notificationLogs.count,
    notifications: notifications.count,
    tagEvents: tagEvents.count,
    redemptions: redemptions.count,
    rateLimits: rateLimits.count,
    billingIntents: billingIntents.count,
    removedFiles: storage.removed,
    keptFiles: storage.kept,
    retention: { sightingsDays: sightingRetentionDays, attributionDays: attributionRetentionDays },
  };
}
