"use client";
import { useAdminAccess } from "./AdminAccess";
import BillingHistory from "./BillingHistory";

import { notify } from "@/lib/toast";
import { confirmAction } from "@/components/ConfirmDialog";
import { useEffect, useState } from "react";
import { Download, Search } from "lucide-react";

import {
  input,
  panel,
  statusLabels,
  formatDate,
  formatTime,
  BillingData,
  requestJson,
  Pagination,
  CopyField,
} from "./shared";
import { useAdminQuery, QueryStatus } from "./useAdminQuery";
import { useSearchParams } from "next/navigation";
export default function BillingPanel() {
  const can = useAdminAccess();
  const params = useSearchParams();
  const [busy, setBusy] = useState("");
  const [reason,setReason] = useState("");
  const [historyId,setHistoryId] = useState("");
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const [billingSearch, setBillingSearch] = useState(params.get("q") || "");
  const [billingStatus, setBillingStatus] = useState(params.get("status") || "");
  const [expiringOnly, setExpiringOnly] = useState(params.get("expiring") === "1");
  const [billingPage, setBillingPage] = useState(1);

  const queryParams = new URLSearchParams({
    page: String(billingPage),
    q: billingSearch,
    status: billingStatus,
    expiring: expiringOnly ? "1" : "",
  });
  const query = useAdminQuery<BillingData>("/api/admin/billing?" + queryParams);
  const { data: billing, loading, refresh } = query;
  async function linkSubscription(id: string, email: string) {
    if(reason.trim().length<10){notify.error("Informe uma justificativa com pelo menos 10 caracteres.");return;}
    if(!(await confirmAction({title:"Alterar vínculo da assinatura?",description:"O vínculo pode alterar o acesso da conta. Confirme o titular antes de continuar."})))return;
    setBusy(id);
    try {
      await requestJson(`/api/admin/billing/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, reason }),
      });
      await refresh();
      notify.success("Conta vinculada à assinatura.");
    } catch (failure) {
      notify.error(failure instanceof Error ? failure.message : "Falha ao vincular.");
    } finally {
      setBusy("");
    }
  }

  async function unlinkSubscription(id: string) {
    if(reason.trim().length<10){notify.error("Informe uma justificativa com pelo menos 10 caracteres.");return;}
    if (
      !(await confirmAction({
        title: "Desvincular assinatura?",
        description: "A assinatura deixará de liberar o acesso desta conta.",
        confirmLabel: "Desvincular",
        tone: "danger",
      }))
    )
      return;
    setBusy(id);
    try {
      await requestJson(`/api/admin/billing/${encodeURIComponent(id)}`, { method: "DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({reason}) });
      await refresh();
      notify.success("Assinatura desvinculada.");
    } catch (failure) {
      notify.error(failure instanceof Error ? failure.message : "Falha ao desvincular.");
    } finally {
      setBusy("");
    }
  }

  return (
    <>
      <QueryStatus {...query} />
      <div className="space-y-4">
        {billing && (
          <section className={panel} aria-labelledby="admin-billing-provider-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="admin-billing-provider-heading" className="font-heading text-xl font-bold">
                Mercado Pago
              </h2>
              <a href={can("billing.export")?"/api/admin/billing/export":undefined} aria-disabled={!can("billing.export")} className="club-button club-button-secondary" download>
                <Download aria-hidden="true" className="h-4 w-4" /> Exportar CSV
              </a>
            </div>
            <p className="mt-2 text-sm">
              {billing.configured
                ? "Provedor de cobrança configurado."
                : "Configure as credenciais em Admin → Integrações."}
            </p>
            <div className="mt-3">
              <CopyField label="URL para cadastrar no provedor de cobrança" value={origin + billing.webhookPath} />
            </div>
            <p className="mt-2 text-sm text-[#533827]/80">
              Use o domínio público HTTPS do app para receber notificações.
            </p>
            <p className="mt-1 text-sm text-[#533827]/80">
              {billing.lastEvent
                ? `Última notificação registrada em ${formatTime.format(new Date(billing.lastEvent.receivedAt))}.`
                : "Aguardando a primeira notificação verificada."}
            </p>
          </section>
        )}

        <section className={`${panel} space-y-4`} aria-labelledby="admin-subscriptions-heading">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="admin-subscriptions-heading" className="font-heading text-xl font-bold">
              Assinaturas
            </h2>
            {billing && (
              <p className="text-sm text-[#533827]/80">
                {billing.counts.active} ativas · {billing.counts.expiring} vencendo · {billing.counts.pending} pendentes
                · {billing.counts.canceled} canceladas · {billing.counts.refunded} estornadas
              </p>
            )}
          </div>

          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              setBillingPage(1);
            }}
          >
            <div className="min-w-48 flex-1">
              <label htmlFor="admin-billing-search" className="block text-xs font-semibold">
                E-mail da assinatura
              </label>
              <input
                id="admin-billing-search"
                className={input}
                placeholder="Buscar e-mail"
                value={billingSearch}
                onChange={(event) => {
                  setBillingSearch(event.target.value);
                  setBillingPage(1);
                }}
              />
            </div>
            <div>
              <label htmlFor="admin-billing-status" className="block text-xs font-semibold">
                Status
              </label>
              <select
                id="admin-billing-status"
                className={input}
                value={billingStatus}
                onChange={(event) => {
                  setBillingStatus(event.target.value);
                  setBillingPage(1);
                }}
              >
                <option value="">Todos</option>
                {Object.entries(statusLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={expiringOnly}
                onChange={(event) => {
                  setExpiringOnly(event.target.checked);
                  setBillingPage(1);
                }}
              />
              Vencem em 7 dias
            </label>
            <button type="submit" className="club-button club-button-secondary" disabled={loading}>
              <Search aria-hidden="true" className="h-4 w-4" /> Buscar
            </button>
          </form>

          {billing?.subscriptions.length === 0 && <p className="text-sm">Nenhuma assinatura encontrada.</p>}
          {can("billing.write")&&<label className="grid gap-1 text-sm font-semibold">Justificativa para alterar vínculos<input className={input} value={reason} onChange={event=>setReason(event.target.value)} minLength={10} maxLength={300}/></label>}
          <ul className="divide-y divide-[#533827]/10">
            {billing?.subscriptions.map((subscription) => (
              <li className="grid gap-2 py-3 lg:grid-cols-2" key={subscription.id}>
                <div className="min-w-0 break-words">
                  <p className="font-semibold">{subscription.email || "Assinatura sem conta vinculada"}</p>
                  <p className="text-sm text-[#533827]/80">
                    {statusLabels[subscription.status] ?? subscription.status}
                    {subscription.paidUntil && ` · Paga até ${formatDate.format(new Date(subscription.paidUntil))}`}
                  </p>
                  <p className="text-xs text-[#533827]/70">
                    Provedor: {subscription.providerStatus}
                    {subscription.paymentStatus && ` · pagamento ${subscription.paymentStatus}`}
                    {subscription.paymentPeriodAt &&
                      ` · período ${formatDate.format(new Date(subscription.paymentPeriodAt))}`}
                  </p>
                  <p className="text-xs break-all text-[#533827]/60">{subscription.id}</p>
                  <button type="button" className="mt-2 font-semibold underline" onClick={()=>setHistoryId(historyId===subscription.id?"":subscription.id)}>Condições e histórico</button>
                  {historyId===subscription.id&&<BillingHistory id={subscription.id}/>}
                </div>
                <div className="flex flex-wrap items-start gap-2">
                  <form
                    className="flex flex-wrap gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const email = String(new FormData(event.currentTarget).get("email"));
                      void linkSubscription(subscription.id, email);
                    }}
                  >
                    <input
                      name="email"
                      type="email"
                      required
                      aria-label="E-mail da conta para vincular"
                      placeholder="E-mail da conta no Clube"
                      className={`${input} flex-1`}
                    />
                    <button
                      type="submit"
                      disabled={Boolean(busy) || loading || !can("billing.write")}
                      className="club-button club-button-secondary"
                    >
                      Vincular
                    </button>
                  </form>
                  {subscription.email && (
                    <button
                      type="button"
                      className="club-button club-button-secondary text-[#934620]"
                      disabled={Boolean(busy) || loading || !can("billing.write")}
                      onClick={() => void unlinkSubscription(subscription.id)}
                    >
                      Desvincular
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {billing && (
            <Pagination
              pagination={billing}
              label="Paginação de assinaturas"
              disabled={loading || Boolean(busy)}
              itemCountLabel={`${billing.total} ${billing.total === 1 ? "assinatura" : "assinaturas"}`}
              onPageChange={setBillingPage}
            />
          )}
        </section>
      </div>
    </>
  );
}
