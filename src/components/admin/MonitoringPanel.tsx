"use client";
import { formatTime, panel } from "./shared";
import { useAdminQuery, QueryStatus } from "./useAdminQuery";
interface Monitoring {
  database: { ok: boolean; latencyMs: number };
  cronStale: boolean;
  backupRetentionDays: number;
  disk: { availableBytes: number; totalBytes: number } | null;
  backup: {
    readable: boolean;
    total: number | null;
    backups: { name: string; sizeBytes: number; modifiedAt: string; uploads: boolean }[];
  };
  runs:
    | {
        id: string;
        trigger: string;
        startedAt: string;
        finishedAt: string | null;
        checked: number;
        sentNotifications: number;
        failedSubscriptions: number;
        ok: boolean;
      }[]
    | null;
}
const size = (bytes: number) => `${(bytes / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;
export default function MonitoringPanel() {
  const query = useAdminQuery<Monitoring>("/api/admin/monitoring");
  const data = query.data;
  return (
    <div className="space-y-4">
      <QueryStatus {...query} />
      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <section className={panel}>
              <h2 className="font-semibold">Banco de dados</h2>
              <p className="mt-2">
                {data.database.ok ? `Acessível · ${data.database.latencyMs} ms` : "Falha de conexão"}
              </p>
            </section>
            <section className={panel}>
              <h2 className="font-semibold">Rotinas de lembretes</h2>
              <p className="mt-2">
                {data.cronStale ? "Sem execução nas últimas 3 horas" : "Execução recente registrada"}
              </p>
            </section>
            <section className={panel}>
              <h2 className="font-semibold">Disco da aplicação</h2>
              <p className="mt-2">
                {data.disk ? `${size(data.disk.availableBytes)} disponíveis` : "Informação indisponível"}
              </p>
            </section>
          </div>
          <section className={panel}>
            <h2 className="font-heading text-xl font-bold">Backups locais</h2>
            <p className="mt-2 text-sm">
              Retenção configurada de {data.backupRetentionDays} dia(s). O inventário mostra até 20 arquivos e a presença da
              pasta de anexos. A integridade e a restauração devem ser conferidas pelo procedimento operacional.
            </p>
            {!data.backup.readable && (
              <p className="mt-2 text-sm text-[#934620]">Diretório de backups ausente ou indisponível.</p>
            )}
            {data.backup.readable && !data.backup.backups.length && (
              <p className="mt-2 text-sm">Nenhum backup do script encontrado.</p>
            )}
            <ul className="mt-3 divide-y divide-[#533827]/10">
              {data.backup.backups.map((backup) => (
                <li key={backup.name} className="py-3 text-sm">
                  <p className="break-all font-semibold">{backup.name}</p>
                  <p>
                    {size(backup.sizeBytes)} · {formatTime.format(new Date(backup.modifiedAt))}
                  </p>
                  <p>{backup.uploads ? "Pasta de anexos presente" : "Pasta de anexos não encontrada"}</p>
                </li>
              ))}
            </ul>
          </section>
          <section className={panel}>
            <h2 className="font-heading text-xl font-bold">Últimas execuções de lembretes</h2>
            {data.runs === null && <p role="alert">Não foi possível consultar o histórico.</p>}
            {data.runs?.length === 0 && <p className="mt-2 text-sm">Nenhuma execução registrada.</p>}
            <ul className="mt-3 divide-y divide-[#533827]/10">
              {data.runs?.map((run) => (
                <li key={run.id} className="py-3 text-sm">
                  <p className="font-semibold">
                    {formatTime.format(new Date(run.startedAt))} · {run.trigger === "admin" ? "Painel" : "Cron"} ·{" "}
                    {!run.finishedAt ? "Sem conclusão registrada" : run.ok ? "Concluída" : "Falhou"}
                  </p>
                  <p>
                    {run.checked} verificados · {run.sentNotifications} envios · {run.failedSubscriptions} falhas
                  </p>
                  {run.finishedAt && (
                    <p>
                      Duração:{" "}
                      {Math.max(
                        0,
                        (new Date(run.finishedAt).getTime() - new Date(run.startedAt).getTime()) / 1000,
                      ).toLocaleString("pt-BR")}{" "}
                      s
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
