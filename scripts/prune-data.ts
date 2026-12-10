import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { getSightingRetentionDays } from "../src/lib/legal";
import { cleanupOrphanVaccinationFiles } from "../src/lib/vaccination-storage";

const day = 86_400_000;

async function main() {
  const now = Date.now();
  const sessionCutoff = new Date(now - 30 * day);
  const codeCutoff = new Date(now - 7 * day);
  const auditCutoff = new Date(now - 180 * day);
  const runCutoff = new Date(now - 90 * day);
  const billingCutoff = new Date(now - 5 * 365 * day);
  const retentionDays = await getSightingRetentionDays();
  const sightingCutoff = new Date(now - retentionDays * day);

  const [sessions, codes, audit, runs, events, sightings] = await Promise.all([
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
  ]);

  const storage = await cleanupOrphanVaccinationFiles();

  console.log("Limpeza concluída:");
  console.log(`- Sessões expiradas/revogadas: ${sessions.count}`);
  console.log(`- Códigos de e-mail expirados: ${codes.count}`);
  console.log(`- Registros de auditoria (180 dias): ${audit.count}`);
  console.log(`- Execuções de lembretes (90 dias): ${runs.count}`);
  console.log(`- Eventos de cobrança (5 anos): ${events.count}`);
  console.log(`- Avistamentos (${retentionDays} dias): ${sightings.count}`);
  console.log(`- Anexos órfãos removidos: ${storage.removed} (${storage.kept} em uso)`);
}

main()
  .catch((error) => {
    console.error("Falha na limpeza de dados:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
