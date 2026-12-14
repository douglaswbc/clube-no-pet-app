"use client";

import { useState } from "react";
import { useAdminAccess } from "./AdminAccess";
import { panel, input, formatDate } from "./shared";
import { QueryStatus, useAdminQuery } from "./useAdminQuery";
import { notify } from "@/lib/toast";

type Campaign = {
  id: string;
  name: string;
  slug: string;
  kind: string;
  source: string;
  medium: string;
  status: string;
  partnerId: string | null;
  notes: string;
  createdAt: string;
  partner?: { id: string; name: string } | null;
  _count?: { leads: number };
};
type Page = { items: Campaign[] };
type PartnerOption = { id: string; name: string };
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
  generatedAt: string;
};

const empty = { name: "", slug: "", kind: "campaign", source: "", medium: "", status: "draft", partnerId: "", notes: "" };
const kinds: Record<string, string> = {
  affiliate: "Afiliado",
  partner: "Parceiro",
  user_referral: "Indicação de usuário",
  campaign: "Campanha",
};
const statuses: Record<string, string> = {
  draft: "Rascunho",
  active: "Ativa",
  paused: "Pausada",
  archived: "Arquivada",
};

export default function CampaignsPanel() {
  const can = useAdminAccess();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [form, setForm] = useState<typeof empty>(empty);
  const [editingId, setEditingId] = useState<string | null>(null);
  const query = useAdminQuery<Page>("/api/admin/campaigns?" + new URLSearchParams({ q, status }));
  const partners = useAdminQuery<{ items: PartnerOption[] }>("/api/admin/partners");
  const attribution = useAdminQuery<AttributionReport>("/api/admin/attribution");
  const items = query.data?.items ?? [];

  function edit(campaign: Campaign) {
    setEditingId(campaign.id);
    setForm({
      name: campaign.name,
      slug: campaign.slug,
      kind: campaign.kind,
      source: campaign.source,
      medium: campaign.medium,
      status: campaign.status,
      partnerId: campaign.partnerId || "",
      notes: campaign.notes,
    });
  }
  function reset() {
    setEditingId(null);
    setForm(empty);
  }
  async function save(event: React.FormEvent) {
    event.preventDefault();
    const res = await fetch("/api/admin/campaigns", {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, id: editingId || undefined }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      notify.error(data?.error || "Não foi possível salvar a campanha.");
      return;
    }
    notify.success(editingId ? "Campanha atualizada." : "Campanha criada.");
    reset();
    void query.refresh();
  }

  return (
    <div className="space-y-4">
      <QueryStatus {...query} />
      {can("affiliates.write") && (
        <section className={panel + " space-y-3"}>
          <h2 className="font-heading text-xl font-bold">{editingId ? "Editar campanha" : "Nova campanha"}</h2>
          <p className="text-sm text-[#533827]/75">
            O identificador da campanha é enviado em <code>utm_campaign</code> e usado na atribuição first-touch do cadastro.
          </p>
          <form onSubmit={save} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <label className="grid gap-1 text-sm font-semibold">Nome<input className={input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={120} /></label>
            <label className="grid gap-1 text-sm font-semibold">Identificador (utm_campaign)<input className={input} value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase() })} required maxLength={80} placeholder="parceiro-pet-shop" /></label>
            <label className="grid gap-1 text-sm font-semibold">Tipo<select className={input} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>{Object.entries(kinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label className="grid gap-1 text-sm font-semibold">Status<select className={input} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>{Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label className="grid gap-1 text-sm font-semibold">Parceiro (opcional)<select className={input} value={form.partnerId} onChange={(e) => setForm({ ...form, partnerId: e.target.value })}><option value="">Sem parceiro</option>{(partners.data?.items ?? []).map((partner) => <option key={partner.id} value={partner.id}>{partner.name}</option>)}</select></label>
            <label className="grid gap-1 text-sm font-semibold">Origem padrão<input className={input} value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} maxLength={80} placeholder="instagram, indicacao..." /></label>
            <label className="grid gap-1 text-sm font-semibold">Mídia padrão<input className={input} value={form.medium} onChange={(e) => setForm({ ...form, medium: e.target.value })} maxLength={80} placeholder="social, link..." /></label>
            <label className="grid gap-1 text-sm font-semibold sm:col-span-2 xl:col-span-3">Observações<input className={input} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={2000} /></label>
            <div className="flex items-end gap-2">
              <button className="club-button club-button-primary" type="submit">{editingId ? "Salvar" : "Criar campanha"}</button>
              {editingId && <button type="button" className="club-button club-button-secondary" onClick={reset}>Cancelar</button>}
            </div>
          </form>
        </section>
      )}

      <section className={panel + " space-y-3"}>
        <div>
          <h2 className="font-heading text-xl font-bold">Campanhas e afiliados</h2>
          <p className="text-sm text-[#533827]/75">Atribuição de origem por UTM e código de indicação. Os relatórios mostram apenas contagens agregadas.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-semibold">Busca<input className={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome, identificador ou origem" /></label>
          <label className="grid gap-1 text-sm font-semibold">Status<select className={input} value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Todas</option>{Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        </div>
        <div className="overflow-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead><tr className="border-b border-[#533827]/10 text-xs uppercase tracking-wide text-[#533827]/65"><th className="py-2 pr-2">Campanha</th><th className="py-2 pr-2">Tipo</th><th className="py-2 pr-2">Parceiro</th><th className="py-2 pr-2">Cadastros</th><th className="py-2 pr-2">Status</th><th className="py-2">Ações</th></tr></thead>
            <tbody>
              {items.map((campaign) => (
                <tr key={campaign.id} className="border-b border-[#533827]/8 align-top">
                  <td className="py-2 pr-2"><div className="font-semibold">{campaign.name}</div><div className="font-mono text-xs text-[#533827]/65">{campaign.slug}</div></td>
                  <td className="py-2 pr-2">{kinds[campaign.kind] || campaign.kind}</td>
                  <td className="py-2 pr-2">{campaign.partner?.name || "—"}</td>
                  <td className="py-2 pr-2">{campaign._count?.leads ?? 0}</td>
                  <td className="py-2 pr-2"><div>{statuses[campaign.status] || campaign.status}</div><div className="text-xs text-[#533827]/65">{formatDate.format(new Date(campaign.createdAt))}</div></td>
                  <td className="py-2">{can("affiliates.write") && <button type="button" className="rounded-full border border-[#533827]/20 px-2 py-1 text-xs font-semibold hover:bg-[#FAF7F2]" onClick={() => edit(campaign)}>Editar</button>}</td>
                </tr>
              ))}
              {items.length === 0 && <tr><td colSpan={6} className="py-6 text-sm text-[#533827]/70">Nenhuma campanha encontrada.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className={panel + " space-y-3"}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-heading text-xl font-bold">Origem dos resultados</h2>
            <p className="text-sm text-[#533827]/75">
              Contagens agregadas por origem first-touch. Não há nomes, e-mails, telefones nem localizações.
              Tags vendidas/ativadas consideram tags vinculadas a contas atribuídas.
            </p>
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
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <h3 className="font-semibold">Por mídia</h3>
                <ul className="mt-1 space-y-1 text-sm">
                  {attribution.data.byMedium.map((row) => <li key={row.source} className="flex justify-between gap-3"><span>{row.source}</span><strong>{row.signups}</strong></li>)}
                  {attribution.data.byMedium.length === 0 && <li className="text-[#533827]/65">Sem dados.</li>}
                </ul>
              </div>
              <div>
                <h3 className="font-semibold">Por campanha</h3>
                <ul className="mt-1 space-y-1 text-sm">
                  {attribution.data.byCampaign.map((row) => <li key={row.source} className="flex justify-between gap-3"><span>{row.source}</span><strong>{row.signups}</strong></li>)}
                  {attribution.data.byCampaign.length === 0 && <li className="text-[#533827]/65">Sem dados.</li>}
                </ul>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
