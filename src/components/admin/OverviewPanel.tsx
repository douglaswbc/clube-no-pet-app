"use client";

import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  CreditCard,
  History,
  KeyRound,
  MonitorSmartphone,
  PawPrint,
  Users,
} from "lucide-react";

import { panel, formatTime, OverviewData, KpiCard } from "./shared";
import { useAdminQuery, QueryStatus } from "./useAdminQuery";
import { useRouter } from "next/navigation";
import ExecutiveMetrics from "./ExecutiveMetrics";
import { useAdminAccess } from "./AdminAccess";
export default function OverviewPanel() {
  const can = useAdminAccess();
  const router = useRouter();
  const query = useAdminQuery<OverviewData>("/api/admin/overview");
  const overview = query.data;
  return (
    <>
      {can("metrics.read") && <ExecutiveMetrics />}
      <QueryStatus {...query} />
      <div className="space-y-4">
        {overview && (
          <>
            <section aria-labelledby="overview-metrics-heading">
              <h2 id="overview-metrics-heading" className="sr-only">
                Indicadores
              </h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <KpiCard
                  label="Usuários"
                  value={overview.users.total}
                  hint={`${overview.users.newLast30Days} novos em 30 dias`}
                  icon={Users}
                />
                <KpiCard
                  label="Assinaturas ativas"
                  value={overview.subscriptions.active}
                  hint={`${overview.subscriptions.expiringSoon} vencem em 7 dias`}
                  icon={CreditCard}
                  tone={overview.subscriptions.expiringSoon ? "attention" : "good"}
                />
                <KpiCard
                  label="Pets"
                  value={overview.pets.total}
                  hint={`${overview.pets.lost} em modo perdido`}
                  icon={PawPrint}
                  tone={overview.pets.lost ? "attention" : "default"}
                />
                <KpiCard
                  label="Lembretes pendentes"
                  value={overview.reminders.pending}
                  hint={`${overview.reminders.overdue} atrasados`}
                  icon={BellRing}
                  tone={overview.reminders.overdue ? "attention" : "default"}
                />
                <KpiCard
                  label="Dispositivos push"
                  value={overview.pushDevices}
                  hint={`${overview.reminders.withoutPush} lembretes sem push`}
                  icon={MonitorSmartphone}
                />
                <KpiCard label="Sessões ativas" value={overview.activeSessions} icon={History} />
              </div>
            </section>

            <section className={panel} aria-labelledby="overview-alerts-heading">
              <h2 id="overview-alerts-heading" className="font-heading text-lg font-bold">
                Pontos de atenção
              </h2>
              <ul className="mt-2 space-y-2 text-sm">
                {overview.subscriptions.expiringSoon > 0 && (
                  <li className="flex flex-wrap items-center gap-2 rounded-xl border border-[#DF8A58]/40 bg-[#F8ECE3]/70 p-3">
                    <AlertTriangle aria-hidden="true" className="h-4 w-4 text-[#934620]" />
                    <span className="flex-1">
                      {overview.subscriptions.expiringSoon} assinatura(s) vencem nos próximos 7 dias.
                    </span>
                    <button
                      type="button"
                      className="font-semibold text-[#934620] underline"
                      onClick={() => router.push("/admin/assinaturas?expiring=1")}
                    >
                      Ver assinaturas
                    </button>
                  </li>
                )}
                {overview.reminders.overdue > 0 && (
                  <li className="flex flex-wrap items-center gap-2 rounded-xl border border-[#C86432]/30 bg-[#F8ECE3]/70 p-3">
                    <BellRing aria-hidden="true" className="h-4 w-4 text-[#934620]" />
                    <span className="flex-1">{overview.reminders.overdue} lembrete(s) de saúde atrasados.</span>
                    <button
                      type="button"
                      className="font-semibold text-[#934620] underline"
                      onClick={() => router.push("/admin/notificacoes")}
                    >
                      Ver lembretes
                    </button>
                  </li>
                )}
                {overview.reminders.withoutPush > 0 && (
                  <li className="flex flex-wrap items-center gap-2 rounded-xl border border-[#533827]/15 bg-[#FAF7F2] p-3">
                    <MonitorSmartphone aria-hidden="true" className="h-4 w-4 text-[#934620]" />
                    <span className="flex-1">
                      {overview.reminders.withoutPush} lembrete(s) pertencem a contas sem dispositivo de notificação.
                    </span>
                    <button
                      type="button"
                      className="font-semibold text-[#934620] underline"
                      onClick={() => router.push("/admin/usuarios?hasPush=0")}
                    >
                      Ver usuários
                    </button>
                  </li>
                )}
                {overview.users.withoutPassword > 0 && (
                  <li className="flex flex-wrap items-center gap-2 rounded-xl border border-[#533827]/15 bg-[#FAF7F2] p-3">
                    <KeyRound aria-hidden="true" className="h-4 w-4 text-[#934620]" />
                    <span className="flex-1">{overview.users.withoutPassword} conta(s) ainda sem senha pessoal.</span>
                    <button
                      type="button"
                      className="font-semibold text-[#934620] underline"
                      onClick={() => router.push("/admin/usuarios?needsPassword=1")}
                    >
                      Ver usuários
                    </button>
                  </li>
                )}
                {overview.subscriptions.pendingOrExpired > 0 && (
                  <li className="flex flex-wrap items-center gap-2 rounded-xl border border-[#533827]/15 bg-[#FAF7F2] p-3">
                    <CreditCard aria-hidden="true" className="h-4 w-4 text-[#934620]" />
                    <span className="flex-1">
                      {overview.subscriptions.pendingOrExpired} assinatura(s) pendentes ou vencidas.
                    </span>
                    <button
                      type="button"
                      className="font-semibold text-[#934620] underline"
                      onClick={() => router.push("/admin/assinaturas?status=pending")}
                    >
                      Ver assinaturas
                    </button>
                  </li>
                )}
                {overview.pets.lost > 0 && (
                  <li className="flex flex-wrap items-center gap-2 rounded-xl border border-[#C86432]/30 bg-[#F8ECE3]/70 p-3">
                    <PawPrint aria-hidden="true" className="h-4 w-4 text-[#934620]" />
                    <span className="flex-1">
                      {overview.pets.lost} pet(s) em modo perdido com página pública ativa.
                    </span>
                  </li>
                )}
                {overview.subscriptions.expiringSoon === 0 &&
                  overview.reminders.overdue === 0 &&
                  overview.reminders.withoutPush === 0 &&
                  overview.users.withoutPassword === 0 &&
                  overview.subscriptions.pendingOrExpired === 0 &&
                  overview.pets.lost === 0 && (
                    <li className="flex items-center gap-2 rounded-xl border border-[#8C9A76]/30 bg-[#8C9A76]/10 p-3">
                      <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-[#4d6840]" />
                      Nenhum alerta crítico no momento.
                    </li>
                  )}
              </ul>
            </section>

            <section className={panel} aria-labelledby="overview-activity-heading">
              <h2 id="overview-activity-heading" className="font-heading text-lg font-bold">
                Últimas atividades
              </h2>
              <dl className="mt-2 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="font-semibold">Última notificação de cobrança</dt>
                  <dd className="text-[#533827]/80">
                    {overview.lastEvent
                      ? `${overview.lastEvent.type} em ${formatTime.format(new Date(overview.lastEvent.receivedAt))}`
                      : "Nenhuma notificação registrada."}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold">Última verificação de lembretes</dt>
                  <dd className="text-[#533827]/80">
                    {overview.lastRun
                      ? `${formatTime.format(new Date(overview.lastRun.startedAt))} · ${overview.lastRun.checked} verificados, ${overview.lastRun.sentNotifications} envios${overview.lastRun.ok ? "" : " (falhou)"}`
                      : "Nenhuma execução registrada."}
                  </dd>
                </div>
              </dl>
            </section>
          </>
        )}
      </div>
    </>
  );
}
