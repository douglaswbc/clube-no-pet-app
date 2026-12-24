"use client";

import { useState, type FormEvent } from "react";
import { useAdminAccess } from "./AdminAccess";
import { panel, input, formatDate } from "./shared";
import { QueryStatus, useAdminQuery } from "./useAdminQuery";
import SectionTabs from "@/components/SectionTabs";
import { confirmAction } from "@/components/ConfirmDialog";
import { notify } from "@/lib/toast";
import { formatBRL } from "@/lib/money";
import { useBrowserOrigin } from "@/lib/use-browser-origin";

type PartnerRow = {
  id: string;
  name: string;
  status: string;
  referralCode: string;
  ownerUserId: string | null;
  owner: { nome: string } | null;
  _count: { commissions: number; acquisitionLeads: number; benefits: number; redemptions: number };
};
type CommissionRow = {
  id: string;
  partnerId: string;
  amountCents: number;
  percent: number;
  status: string;
  notes: string;
  createdAt: string;
  paidAt: string | null;
  partner: { name: string };
  user: { nome: string } | null;
};
type AffiliatesData = {
  totals: {
    partners: number;
    activePartners: number;
    signups: number;
    pendingCommissions: number;
    pendingCents: number;
    paidCents: number;
  };
  partners: PartnerRow[];
  commissions: CommissionRow[];
};
type ChannelMetrics = {
  source: string;
  signups: number;
  activations: number;
  subscriptions: number;
  tagSales: number;
  redemptions: number;
};
type AttributionReport = {
  totals: Omit<ChannelMetrics, "source">;
  bySource: ChannelMetrics[];
  byMedium: ChannelMetrics[];
  byCampaign: ChannelMetrics[];
};
type UserOption = { id: string; nome: string; email: string };

const commissionStatus: Record<string, string> = {
  pending: "Pendente",
  paid: "Paga",
  reversed: "Estornada",
};

export default function AffiliatesPanel() {
  const can = useAdminAccess();
  const origin = useBrowserOrigin();
  const [activeTab, setActiveTab] = useState("visao");
  const query = useAdminQuery<AffiliatesData>("/api/admin/affiliates");
  const attribution = useAdminQuery<AttributionReport>("/api/admin/attribution");
  const [userQuery, setUserQuery] = useState("");
  const [userOptions, setUserOptions] = useState<UserOption[]>([]);
  const [selectedUser, setSelectedUser] = useState<UserOption | null>(null);
  const [correctionCode, setCorrectionCode] = useState("");
  const [correctionReason, setCorrectionReason] = useState("");
  const [correcting, setCorrecting] = useState(false);

  const data = query.data;

  async function searchUsers() {
    try {
      const response = await fetch("/api/admin/affiliates/users?q=" + encodeURIComponent(userQuery), { cache: "no-store" });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || "Não foi possível buscar contas.");
      setUserOptions(result.items ?? []);
    } catch (failure) {
      notify.error(failure instanceof Error ? failure.message : "Não foi possível buscar contas.");
    }
  }

  async function updateCommission(commission: CommissionRow, status: "paid" | "pending") {
    const confirmed = await confirmAction({
      title: status === "paid" ? "Marcar comissão como paga?" : "Voltar comissão para pendente?",
      description: `${commission.partner.name} · ${formatBRL(commission.amountCents)} (${commission.percent}%).`,
      confirmLabel: status === "paid" ? "Marcar paga" : "Voltar para pendente",
    });
    if (!confirmed) return;
    try {
      const response = await fetch(`/api/admin/affiliates/commissions/${commission.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || "Não foi possível atualizar a comissão.");
      notify.success("Comissão atualizada.");
      void query.refresh();
    } catch (failure) {
      notify.error(failure instanceof Error ? failure.message : "Não foi possível atualizar a comissão.");
    }
  }

  function exportCommissionsCsv() {
    const rows = (data?.commissions ?? []).map((row) =>
      [formatDate.format(new Date(row.createdAt)), row.partner.name, row.user?.nome || "", formatBRL(row.amountCents), `${row.percent}%`, commissionStatus[row.status] || row.status]
        .map((value) => `"${String(value).replaceAll('"', '""')}"`)
        .join(";"),
    );
    const csv = ["Data;Parceiro;Indicado;Valor;Percentual;Status", ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "comissoes-afiliados.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function correctLink(event: FormEvent) {
    event.preventDefault();
    if (!selectedUser) {
      notify.error("Selecione a conta do tutor.");
      return;
    }
    setCorrecting(true);
    try {
      const response = await fetch("/api/admin/affiliates/referral-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: selectedUser.id, code: correctionCode, reason: correctionReason }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || "Não foi possível corrigir o vínculo.");
      notify.success("Vínculo corrigido e registrado na auditoria.");
      setCorrectionCode("");
      setCorrectionReason("");
      void query.refresh();
    } catch (failure) {
      notify.error(failure instanceof Error ? failure.message : "Não foi possível corrigir o vínculo.");
    } finally {
      setCorrecting(false);
    }
  }

  return (
    <div className="space-y-4">
      <SectionTabs
        idPrefix="afiliados-admin"
        ariaLabel="Seções de afiliados"
        tabs={[
          { id: "visao", label: "Visão geral" },
          { id: "afiliados", label: "Afiliados" },
          { id: "comissoes", label: "Comissões" },
          { id: "atribuicao", label: "Atribuição" },
          { id: "correcoes", label: "Correções" },
        ]}
        activeId={activeTab}
        onChange={setActiveTab}
      />

      <div role="tabpanel" id="afiliados-admin-panel-visao" aria-labelledby="afiliados-admin-tab-visao" hidden={activeTab !== "visao"}>
        <QueryStatus {...query} />
        {data && (
          <dl className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
            <div className={panel}><dt className="text-xs font-semibold text-[#533827]/70">Parceiros ativos</dt><dd className="font-heading text-2xl font-bold">{data.totals.activePartners}<span className="text-sm font-normal text-[#533827]/60"> / {data.totals.partners}</span></dd></div>
            <div className={panel}><dt className="text-xs font-semibold text-[#533827]/70">Cadastros atribuídos</dt><dd className="font-heading text-2xl font-bold">{data.totals.signups}</dd></div>
            <div className={panel}><dt className="text-xs font-semibold text-[#533827]/70">Comissões pendentes</dt><dd className="font-heading text-2xl font-bold">{formatBRL(data.totals.pendingCents)}</dd><p className="text-xs text-[#533827]/65">{data.totals.pendingCommissions} registro(s)</p></div>
            <div className={panel}><dt className="text-xs font-semibold text-[#533827]/70">Comissões pagas</dt><dd className="font-heading text-2xl font-bold">{formatBRL(data.totals.paidCents)}</dd></div>
          </dl>
        )}
      </div>

      <div role="tabpanel" id="afiliados-admin-panel-afiliados" aria-labelledby="afiliados-admin-tab-afiliados" hidden={activeTab !== "afiliados"}>
        <section className={panel + " space-y-3"}>
          <div>
            <h2 className="font-heading text-xl font-bold">Afiliados</h2>
            <p className="text-sm text-[#533827]/75">Parceiros com conta vinculada acessam a própria área em /afiliados. O cadastro comercial continua em Parceiros.</p>
          </div>
          <div className="overflow-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead><tr className="border-b border-[#533827]/10 text-xs uppercase tracking-wide text-[#533827]/65"><th className="py-2 pr-2">Afiliado</th><th className="py-2 pr-2">Responsável</th><th className="py-2 pr-2">Código</th><th className="py-2 pr-2">Cadastros</th><th className="py-2 pr-2">Comissões</th><th className="py-2">Status</th></tr></thead>
              <tbody>
                {(data?.partners ?? []).map((partner) => (
                  <tr key={partner.id} className="border-b border-[#533827]/8 align-top">
                    <td className="py-2 pr-2 font-semibold">{partner.name}</td>
                    <td className="py-2 pr-2">{partner.owner?.nome || "Sem conta vinculada"}</td>
                    <td className="py-2 pr-2">
                      <span className="font-mono text-xs">{partner.referralCode}</span>
                      <button
                        type="button"
                        className="mt-1 block text-xs underline"
                        onClick={() => {
                          void navigator.clipboard?.writeText(`${origin}/cadastro?ref=${encodeURIComponent(partner.referralCode)}`)
                            .then(() => notify.success("Link copiado."))
                            .catch(() => notify.error("Não foi possível copiar."));
                        }}
                      >
                        Copiar link
                      </button>
                    </td>
                    <td className="py-2 pr-2">{partner._count.acquisitionLeads}</td>
                    <td className="py-2 pr-2">{partner._count.commissions}</td>
                    <td className="py-2">{partner.status}</td>
                  </tr>
                ))}
                {data && data.partners.length === 0 && <tr><td colSpan={6} className="py-6 text-sm text-[#533827]/70">Nenhum parceiro cadastrado.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div role="tabpanel" id="afiliados-admin-panel-comissoes" aria-labelledby="afiliados-admin-tab-comissoes" hidden={activeTab !== "comissoes"}>
        <section className={panel + " space-y-3"}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-heading text-xl font-bold">Comissões</h2>
              <p className="text-sm text-[#533827]/75">Créditos da primeira cobrança aprovada de cada indicado. O repasse é manual.</p>
            </div>
            <button type="button" className="club-button club-button-secondary" disabled={!data?.commissions.length} onClick={exportCommissionsCsv}>
              Exportar CSV
            </button>
          </div>
          <div className="overflow-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead><tr className="border-b border-[#533827]/10 text-xs uppercase tracking-wide text-[#533827]/65"><th className="py-2 pr-2">Data</th><th className="py-2 pr-2">Parceiro</th><th className="py-2 pr-2">Indicado</th><th className="py-2 pr-2">Valor</th><th className="py-2 pr-2">Status</th><th className="py-2">Ação</th></tr></thead>
              <tbody>
                {(data?.commissions ?? []).map((commission) => (
                  <tr key={commission.id} className="border-b border-[#533827]/8 align-top">
                    <td className="py-2 pr-2">{formatDate.format(new Date(commission.createdAt))}</td>
                    <td className="py-2 pr-2 font-semibold">{commission.partner.name}</td>
                    <td className="py-2 pr-2">{commission.user?.nome || "—"}</td>
                    <td className="py-2 pr-2">{formatBRL(commission.amountCents)} <span className="text-xs text-[#533827]/60">({commission.percent}%)</span></td>
                    <td className="py-2 pr-2">{commissionStatus[commission.status] || commission.status}</td>
                    <td className="py-2">
                      {can("affiliates.write") && commission.status === "pending" && (
                        <button type="button" className="rounded-full border border-[#533827]/20 px-2 py-1 text-xs font-semibold hover:bg-[#FAF7F2]" onClick={() => void updateCommission(commission, "paid")}>
                          Marcar paga
                        </button>
                      )}
                      {can("affiliates.write") && commission.status === "paid" && (
                        <button type="button" className="rounded-full border border-[#533827]/20 px-2 py-1 text-xs font-semibold hover:bg-[#FAF7F2]" onClick={() => void updateCommission(commission, "pending")}>
                          Voltar pendente
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {data && data.commissions.length === 0 && <tr><td colSpan={6} className="py-6 text-sm text-[#533827]/70">Nenhuma comissão registrada.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div role="tabpanel" id="afiliados-admin-panel-atribuicao" aria-labelledby="afiliados-admin-tab-atribuicao" hidden={activeTab !== "atribuicao"}>
        <section className={panel + " space-y-3"}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-heading text-xl font-bold">Origem dos resultados</h2>
              <p className="text-sm text-[#533827]/75">Contagens agregadas por origem first-touch. Sem nomes, e-mails, telefones ou localizações.</p>
            </div>
            <button type="button" className="club-button club-button-secondary" disabled={attribution.loading} onClick={() => void attribution.refresh()}>
              Atualizar
            </button>
          </div>
          {attribution.error && <p role="alert" className="text-sm text-[#934620]">{attribution.error}</p>}
          {attribution.data && (
            <>
              <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
                <div><dt className="text-xs font-semibold text-[#533827]/70">Cadastros</dt><dd className="font-heading text-2xl font-bold">{attribution.data.totals.signups}</dd></div>
                <div><dt className="text-xs font-semibold text-[#533827]/70">Ativações</dt><dd className="font-heading text-2xl font-bold">{attribution.data.totals.activations}</dd></div>
                <div><dt className="text-xs font-semibold text-[#533827]/70">Assinaturas</dt><dd className="font-heading text-2xl font-bold">{attribution.data.totals.subscriptions}</dd></div>
                <div><dt className="text-xs font-semibold text-[#533827]/70">Tags vendidas/ativadas</dt><dd className="font-heading text-2xl font-bold">{attribution.data.totals.tagSales + attribution.data.totals.activations}</dd></div>
                <div><dt className="text-xs font-semibold text-[#533827]/70">Resgates</dt><dd className="font-heading text-2xl font-bold">{attribution.data.totals.redemptions}</dd></div>
              </dl>
              <div className="overflow-auto">
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead><tr className="border-b border-[#533827]/10 text-xs uppercase tracking-wide text-[#533827]/65"><th className="py-2 pr-2">Origem</th><th className="py-2 pr-2">Cadastros</th><th className="py-2 pr-2">Ativações</th><th className="py-2 pr-2">Assinaturas</th><th className="py-2 pr-2">Tags vendidas</th><th className="py-2">Resgates</th></tr></thead>
                  <tbody>
                    {attribution.data.bySource.map((row) => (
                      <tr key={row.source} className="border-b border-[#533827]/8">
                        <td className="py-2 pr-2 font-semibold">{row.source}</td>
                        <td className="py-2 pr-2">{row.signups}</td>
                        <td className="py-2 pr-2">{row.activations}</td>
                        <td className="py-2 pr-2">{row.subscriptions}</td>
                        <td className="py-2 pr-2">{row.tagSales}</td>
                        <td className="py-2">{row.redemptions}</td>
                      </tr>
                    ))}
                    {attribution.data.bySource.length === 0 && <tr><td colSpan={6} className="py-6 text-sm text-[#533827]/70">Sem dados de atribuição registrados.</td></tr>}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>

      <div role="tabpanel" id="afiliados-admin-panel-correcoes" aria-labelledby="afiliados-admin-tab-correcoes" hidden={activeTab !== "correcoes"}>
        <section className={panel + " space-y-3"}>
          <div>
            <h2 className="font-heading text-xl font-bold">Corrigir vínculo de indicação</h2>
            <p className="text-sm text-[#533827]/75">O tutor nunca remove o vínculo. Esta correção exige motivo, fica registrada na auditoria e só troca vínculos ainda não recompensados.</p>
          </div>
          {can("affiliates.write") ? (
            <form className="space-y-3" onSubmit={correctLink}>
              <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                <input className={input} value={userQuery} onChange={(e) => setUserQuery(e.target.value)} placeholder="Buscar tutor por nome ou e-mail" aria-label="Buscar tutor por nome ou e-mail" />
                <button type="button" className="club-button club-button-secondary" onClick={() => void searchUsers()}>Buscar conta</button>
              </div>
              {userOptions.length > 0 && (
                <ul className="space-y-1">
                  {userOptions.map((option) => (
                    <li key={option.id}>
                      <button
                        type="button"
                        className={`w-full rounded-xl border px-3 py-2 text-left text-sm ${selectedUser?.id === option.id ? "border-[#934620]/60 bg-[#F8ECE3] font-semibold" : "border-[#533827]/15 hover:bg-[#FAF7F2]"}`}
                        onClick={() => setSelectedUser(option)}
                      >
                        {option.nome || "Sem nome"} · {option.email}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {selectedUser && <p role="status" className="text-sm">Conta selecionada: <strong>{selectedUser.nome || selectedUser.email}</strong></p>}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-sm font-semibold">Novo código
                  <input className={input} value={correctionCode} onChange={(e) => setCorrectionCode(e.target.value.toUpperCase())} required maxLength={32} placeholder="NP-XXXXXX ou CNP-XXXXXX" />
                </label>
                <label className="grid gap-1 text-sm font-semibold">Motivo da correção
                  <input className={input} value={correctionReason} onChange={(e) => setCorrectionReason(e.target.value)} required minLength={10} maxLength={500} placeholder="Ex.: link aberto em outro navegador" />
                </label>
              </div>
              <button type="submit" className="club-button club-button-primary" disabled={correcting}>
                {correcting ? "Corrigindo…" : "Corrigir vínculo"}
              </button>
            </form>
          ) : (
            <p className="text-sm text-[#533827]/70">Seu perfil pode consultar, mas não corrigir vínculos.</p>
          )}
        </section>
      </div>
    </div>
  );
}
