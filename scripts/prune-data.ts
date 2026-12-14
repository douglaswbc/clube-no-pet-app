import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { pruneExpiredData } from "../src/lib/prune-data";

async function main() {
  const result = await pruneExpiredData();

  console.log("Limpeza concluída:");
  console.log(`- Sessões expiradas/revogadas: ${result.sessions}`);
  console.log(`- Códigos de e-mail expirados: ${result.codes}`);
  console.log(`- Sessões administrativas expiradas/revogadas: ${result.adminSessions}`);
  console.log(`- Códigos de recuperação administrativos usados (180 dias): ${result.adminRecoveryCodes}`);
  console.log(`- Registros de auditoria (180 dias): ${result.audit}`);
  console.log(`- Execuções de lembretes (90 dias): ${result.runs}`);
  console.log(`- Eventos de cobrança (5 anos): ${result.events}`);
  console.log(`- Avistamentos (${result.retention.sightingsDays} dias): ${result.sightings}`);
  console.log(`- Origens de aquisição (${result.retention.attributionDays} dias): ${result.leads}`);
  console.log(`- Histórico de notificações (365 dias): ${result.notificationLogs}`);
  console.log(`- Caixa de avisos interna (180 dias): ${result.notifications}`);
  console.log(`- Eventos de tag (2 anos): ${result.tagEvents}`);
  console.log(`- Resgates de benefícios (5 anos): ${result.redemptions}`);
  console.log(`- Contadores de tentativas expirados: ${result.rateLimits}`);
  console.log(`- Anexos órfãos removidos: ${result.removedFiles} (${result.keptFiles} em uso)`);
}

main()
  .catch((error) => {
    console.error("Falha na limpeza de dados:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
