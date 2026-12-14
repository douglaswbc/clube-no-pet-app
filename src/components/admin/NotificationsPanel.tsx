"use client";

import { useState } from "react";
import { RefreshCw, RotateCcw, Send } from "lucide-react";
import PaginationControls from "@/components/PaginationControls";
import { notify } from "@/lib/toast";

import { panel, input, formatTime, ReminderRunInfo, OverviewData, requestJson } from "./shared";
import { useAdminQuery, QueryStatus } from "./useAdminQuery";

const channelLabels: Record<string, string> = {
  push: "Notificação no app",
  email: "E-mail",
  whatsapp: "WhatsApp",
  inapp: "Aviso interno",
};

const categoryLabels: Record<string, string> = {
  security: "Segurança",
  health: "Saúde",
  sighting: "Avistamentos",
  subscription: "Assinatura",
  support: "Suporte",
  benefits: "Benefícios",
  marketing: "Marketing",
};

const statusLabels: Record<string, string> = {
  pending: "Pendente",
  sent: "Enviada",
  delivered: "Entregue",
  failed: "Falhou",
  skipped: "Não enviada",
  suppressed: "Bloqueada por preferência",
  rate_limited: "Limite atingido",
  budget_exceeded: "Orçamento atingido",
};

const kindLabels: Record<string, string> = {
  transactional: "Transacional",
  promotional: "Promocional",
  essential: "Essencial",
};

interface NotificationLogItem {
  id: string;
  channel: string;
  category: string;
  kind: string;
  template: string;
  title: string;
  status: string;
  provider: string;
  recipient: string;
  attempts: number;
  error: string;
  costCents: number;
  createdAt: string;
  sentAt: string | null;
  deliveredAt: string | null;
  user: { id: string; nome: string };
}

interface NotificationHistory extends Record<string, unknown> {
  items: NotificationLogItem[];
  counts: Record<string, number>;
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

const retryable = new Set(["failed", "rate_limited", "budget_exceeded", "skipped"]);

export default function NotificationsPanel() {
  const [busy, setBusy] = useState("");
  const [runResult, setRunResult] = useState<ReminderRunInfo>();
  const [retentionResult, setRetentionResult] = useState("");
  const [retrying, setRetrying] = useState("");
  const [filters, setFilters] = useState({
    channel: "",
    category: "",
    kind: "",
    status: "",
    q: "",
    from: "",
    to: "",
    page: "1",
  });
  const [bulk, setBulk] = useState({
    segment: "marketing_opt_in",
    category: "support",
    kind: "transactional",
    subject: "",
    body: "",
    channels: { push: true, email: true, inapp: true },
    userIds: "",
    confirm: "",
  });
  const [bulkResult, setBulkResult] = useState("");

  const query = useAdminQuery<OverviewData>("/api/admin/overview");
  const { data: overview, loading, refresh } = query;

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  const historyQuery = useAdminQuery<NotificationHistory>(`/api/admin/notifications?${params.toString()}`);

  async function runReminders() {
    setBusy("reminders");
    setRunResult(undefined);
    try {
      const result = await requestJson<ReminderRunInfo>("/api/admin/reminders/run", { method: "POST" });
      setRunResult(result);
      await Promise.all([refresh(), historyQuery.refresh()]);
      if (result.ok) notify.success(`${result.checked} lembretes verificados, ${result.sentNotifications} envios.`);
      else notify.error(result.error || "A verificação falhou.");
    } catch (failure) {
      await refresh();
      notify.error(failure instanceof Error ? failure.message : "Não foi possível executar a verificação.");
    } finally {
      setBusy("");
    }
  }

  async function runRetention() {
    setBusy("retention");
    setRetentionResult("");
    try {
      const result = await requestJson<{
        checkedUsers: number;
        planned: number;
        delivered: number;
        skipped: number;
        failed: number;
      }>("/api/admin/retention/run", { method: "POST" });
      const summary = `${result.checkedUsers} contas verificadas, ${result.planned} lembretes planejados, ${result.delivered} entregas, ${result.skipped} bloqueios, ${result.failed} falhas.`;
      setRetentionResult(summary);
      notify.success("Rotina de retenção concluída.");
      await historyQuery.refresh();
    } catch (failure) {
      notify.error(failure instanceof Error ? failure.message : "A rotina de retenção falhou.");
    } finally {
      setBusy("");
    }
  }

  async function retry(log: NotificationLogItem) {    setRetrying(log.id);
    try {
      await requestJson("/api/admin/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "retry", id: log.id }),
      });
      notify.success("Notificação reprocessada.");
      await historyQuery.refresh();
    } catch (failure) {
      notify.error(failure instanceof Error ? failure.message : "Não foi possível reprocessar.");
    } finally {
      setRetrying("");
    }
  }

  async function sendBulk() {
    setBusy("bulk");
    setBulkResult("");
    try {
      const marketing = bulk.segment === "marketing_opt_in";
      const response = await requestJson<{
        recipients: number;
        delivered: number;
        skipped: number;
        failed: number;
      }>("/api/admin/notifications/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          segment: bulk.segment,
          category: marketing ? "marketing" : bulk.category,
          kind: marketing ? "promotional" : bulk.kind,
          subject: bulk.subject,
          body: bulk.body,
          channels: Object.entries(bulk.channels)
            .filter(([, enabled]) => enabled)
            .map(([channel]) => channel),
          userIds: bulk.segment === "selected_users"
            ? bulk.userIds.split(/[\s,;]+/).map((item) => item.trim()).filter(Boolean)
            : undefined,
          confirm: bulk.confirm,
        }),
      });
      const summary = `${response.recipients} contas no segmento: ${response.delivered} entregas, ${response.skipped} bloqueios, ${response.failed} falhas.`;
      setBulkResult(summary);
      notify.success("Comunicação processada.");
      setBulk({ ...bulk, confirm: "" });
      await historyQuery.refresh();
    } catch (failure) {
      notify.error(failure instanceof Error ? failure.message : "Não foi possível enviar a comunicação.");
    } finally {
      setBusy("");
    }
  }

  return (
    <>
      <QueryStatus {...query} />
      <section className={panel} aria-labelledby="admin-reminders-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="admin-reminders-heading" className="font-heading text-xl font-bold">
            Verificação de lembretes
          </h2>
          <button
            type="button"
            className="club-button club-button-primary"
            disabled={Boolean(busy) || loading}
            onClick={() => void runReminders()}
          >
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            {busy === "reminders" ? "Executando…" : "Executar agora"}
          </button>
          <button
            type="button"
            className="club-button club-button-secondary"
            disabled={Boolean(busy) || loading}
            onClick={() => void runRetention()}
          >
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            {busy === "retention" ? "Executando…" : "Executar retenção"}
          </button>
        </div>
        <p className="mt-2 text-sm text-[#533827]/80">
          O cron continua executando automaticamente. Use este botão para conferir a fila ou reenviar os avisos
          pendentes. Os canais são decididos pelas preferências de cada tutor.
        </p>
        {overview?.lastRun ? (
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-xs font-semibold text-[#533827]/75">Execução</dt>
              <dd>{formatTime.format(new Date(overview.lastRun.startedAt))}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-[#533827]/75">Origem</dt>
              <dd>{overview.lastRun.trigger === "admin" ? "Painel" : "Cron"}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-[#533827]/75">Verificados</dt>
              <dd>
                {overview.lastRun.checked} ({overview.lastRun.eligible} elegíveis)
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-[#533827]/75">Envios</dt>
              <dd>
                {overview.lastRun.sentNotifications} · {overview.lastRun.failedSubscriptions} falhas
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-[#533827]/75">Status</dt>
              <dd className={overview.lastRun.ok ? "text-[#4d6840]" : "text-[#934620]"}>
                {overview.lastRun.ok ? "Concluída" : "Falhou"}
              </dd>
            </div>
            <div className="col-span-2 sm:col-span-3">
              <dt className="text-xs font-semibold text-[#533827]/75">Detalhe</dt>
              <dd className="break-words">{overview.lastRun.error || "Sem erros."}</dd>
            </div>
          </dl>
        ) : (
          <p className="mt-2 text-sm">Nenhuma execução registrada ainda.</p>
        )}
        {runResult && (
          <p role="status" className="mt-3 rounded-xl bg-[#F8ECE3] p-3 text-sm">
            Resultado: {runResult.checked} verificados, {runResult.eligible} elegíveis, {runResult.sentNotifications}{" "}
            envios, {runResult.failedSubscriptions} falhas.
          </p>
        )}
        {retentionResult && (
          <p role="status" className="mt-3 rounded-xl bg-[#F3F5EE] p-3 text-sm">
            Retenção: {retentionResult}
          </p>
        )}
      </section>

      <section className={panel} aria-labelledby="admin-notification-history-heading">
        <h2 id="admin-notification-history-heading" className="font-heading text-xl font-bold">
          Histórico de envios
        </h2>
        <p className="mt-1 text-sm text-[#533827]/75">
          Destinatários aparecem mascarados. Falhas e bloqueios podem ser reprocessados quando as preferências e a
          configuração do canal permitirem.
        </p>

        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <label className="grid gap-1 text-xs font-semibold">
            Canal
            <select className={input} value={filters.channel} onChange={(event) => setFilters({ ...filters, channel: event.target.value, page: "1" })}>
              <option value="">Todos</option>
              {Object.entries(channelLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Categoria
            <select className={input} value={filters.category} onChange={(event) => setFilters({ ...filters, category: event.target.value, page: "1" })}>
              <option value="">Todas</option>
              {Object.entries(categoryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Tipo
            <select className={input} value={filters.kind} onChange={(event) => setFilters({ ...filters, kind: event.target.value, page: "1" })}>
              <option value="">Todos</option>
              {Object.entries(kindLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Status
            <select className={input} value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value, page: "1" })}>
              <option value="">Todos</option>
              {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            De
            <input className={input} type="date" value={filters.from} onChange={(event) => setFilters({ ...filters, from: event.target.value, page: "1" })} />
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Até
            <input className={input} type="date" value={filters.to} onChange={(event) => setFilters({ ...filters, to: event.target.value, page: "1" })} />
          </label>
          <label className="grid gap-1 text-xs font-semibold sm:col-span-2">
            Busca
            <input className={input} value={filters.q} placeholder="Assunto, modelo, e-mail ou nome do tutor" onChange={(event) => setFilters({ ...filters, q: event.target.value, page: "1" })} />
          </label>
        </div>

        {historyQuery.loading && <p role="status" className="mt-3 text-sm">Carregando histórico…</p>}
        {historyQuery.error && <p role="alert" className="mt-3 text-sm text-[#934620]">{historyQuery.error}</p>}

        {historyQuery.data && (
          <>
            <p className="mt-3 text-xs text-[#533827]/70">
              {historyQuery.data.total} registros. {Object.entries(historyQuery.data.counts).map(([status, count]) => `${statusLabels[status] ?? status}: ${count}`).join(" · ")}
            </p>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#533827]/10 text-xs uppercase tracking-wide text-[#533827]/65">
                    <th className="py-2 pr-2">Data</th>
                    <th className="py-2 pr-2">Canal</th>
                    <th className="py-2 pr-2">Tipo</th>
                    <th className="py-2 pr-2">Assunto</th>
                    <th className="py-2 pr-2">Tutor</th>
                    <th className="py-2 pr-2">Status</th>
                    <th className="py-2 pr-2">Tentativas</th>
                    <th className="py-2 pr-2">Detalhe</th>
                    <th className="py-2">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {historyQuery.data.items.map((log) => (
                    <tr key={log.id} className="border-b border-[#533827]/5 align-top">
                      <td className="py-2 pr-2 whitespace-nowrap">{formatTime.format(new Date(log.createdAt))}</td>
                      <td className="py-2 pr-2">{channelLabels[log.channel] ?? log.channel}</td>
                      <td className="py-2 pr-2">{kindLabels[log.kind] ?? log.kind}<br /><span className="text-xs text-[#533827]/65">{categoryLabels[log.category] ?? log.category}</span></td>
                      <td className="py-2 pr-2">{log.title || "—"}<br /><span className="text-xs text-[#533827]/65">{log.template || log.provider}</span></td>
                      <td className="py-2 pr-2">{log.user.nome}<br /><span className="text-xs text-[#533827]/65">{log.recipient || "—"}</span></td>
                      <td className="py-2 pr-2">{statusLabels[log.status] ?? log.status}</td>
                      <td className="py-2 pr-2">{log.attempts}</td>
                      <td className="max-w-[220px] py-2 pr-2 break-words text-xs">{log.error || (log.costCents ? `Custo: ${(log.costCents / 100).toFixed(2)}` : "—")}</td>
                      <td className="py-2">
                        {retryable.has(log.status) && (
                          <button
                            type="button"
                            className="club-button club-button-secondary"
                            disabled={retrying === log.id}
                            onClick={() => void retry(log)}
                          >
                            <RotateCcw aria-hidden="true" className="h-4 w-4" />
                            {retrying === log.id ? "…" : "Reprocessar"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {historyQuery.data.items.length === 0 && <p className="mt-2 text-sm">Nenhum envio encontrado com estes filtros.</p>}
            <div className="mt-3">
              <PaginationControls
                page={historyQuery.data.page}
                totalPages={historyQuery.data.totalPages}
                label="Histórico de notificações"
                disabled={historyQuery.loading}
                onPageChange={(page) => setFilters({ ...filters, page: String(page) })}
              />
            </div>
          </>
        )}
      </section>

      <section className={panel} aria-labelledby="admin-bulk-heading">
        <h2 id="admin-bulk-heading" className="flex items-center gap-2 font-heading text-xl font-bold">
          <Send aria-hidden="true" className="h-5 w-5 text-[#934620]" />
          Comunicação em massa segmentada
        </h2>
        <p className="mt-1 text-sm text-[#533827]/75">
          Só envia para contas com opt-in explícito de marketing ou para uma lista selecionada. Cada conta continua
          respeitando suas preferências por canal. WhatsApp não é usado em massa.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <label className="grid gap-1 text-xs font-semibold">
            Segmento
            <select className={input} value={bulk.segment} onChange={(event) => setBulk({ ...bulk, segment: event.target.value })}>
              <option value="marketing_opt_in">Opt-in de marketing</option>
              <option value="selected_users">Contas selecionadas (até 50)</option>
            </select>
          </label>
          {bulk.segment === "selected_users" ? (
            <label className="grid gap-1 text-xs font-semibold">
              IDs das contas (separados por vírgula)
              <input className={input} value={bulk.userIds} onChange={(event) => setBulk({ ...bulk, userIds: event.target.value })} />
            </label>
          ) : (
            <label className="grid gap-1 text-xs font-semibold">
              Categoria fixa
              <input className={input} value="Marketing (promocional)" readOnly />
            </label>
          )}
          {bulk.segment === "selected_users" && (
            <>
              <label className="grid gap-1 text-xs font-semibold">
                Categoria
                <select className={input} value={bulk.category} onChange={(event) => setBulk({ ...bulk, category: event.target.value })}>
                  {Object.entries(categoryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-xs font-semibold">
                Tipo
                <select className={input} value={bulk.kind} onChange={(event) => setBulk({ ...bulk, kind: event.target.value })}>
                  {Object.entries(kindLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
            </>
          )}
          <label className="grid gap-1 text-xs font-semibold">
            Assunto
            <input className={input} value={bulk.subject} maxLength={160} onChange={(event) => setBulk({ ...bulk, subject: event.target.value })} />
          </label>
          <label className="grid gap-1 text-xs font-semibold sm:col-span-2">
            Mensagem
            <textarea className={`${input} min-h-24 py-2`} value={bulk.body} maxLength={4000} onChange={(event) => setBulk({ ...bulk, body: event.target.value })} />
          </label>
          <fieldset className="text-xs font-semibold sm:col-span-2">
            <legend className="mb-1">Canais</legend>
            <div className="flex flex-wrap gap-3 text-sm font-normal">
              {(["push", "email", "inapp"] as const).map((channel) => (
                <label key={channel} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[#934620]"
                    checked={bulk.channels[channel]}
                    onChange={(event) => setBulk({ ...bulk, channels: { ...bulk.channels, [channel]: event.target.checked } })}
                  />
                  {channelLabels[channel]}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="grid gap-1 text-xs font-semibold">
            Confirmação
            <input className={input} value={bulk.confirm} placeholder="Digite ENVIAR" onChange={(event) => setBulk({ ...bulk, confirm: event.target.value })} />
          </label>
          <div className="flex items-end">
            <button type="button" className="club-button club-button-primary" disabled={busy === "bulk"} onClick={() => void sendBulk()}>
              {busy === "bulk" ? "Processando…" : "Enviar comunicação"}
            </button>
          </div>
        </div>
        {bulkResult && <p role="status" className="mt-3 rounded-xl bg-[#F8ECE3] p-3 text-sm">{bulkResult}</p>}
      </section>
    </>
  );
}
