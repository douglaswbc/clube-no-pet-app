"use client";

import { useState } from "react";
import { useAdminAccess } from "./AdminAccess";
import { panel, input, formatDate } from "./shared";
import { QueryStatus, useAdminQuery } from "./useAdminQuery";
import { notify } from "@/lib/toast";
import { confirmAction } from "@/components/ConfirmDialog";
import AdminDataTable from "./AdminDataTable";
import { slugify } from "@/lib/slug";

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
  const [kindFilter, setKindFilter] = useState("");
  const [partnerFilter, setPartnerFilter] = useState("");
  const [form, setForm] = useState<typeof empty>(empty);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const query = useAdminQuery<Page>("/api/admin/campaigns?" + new URLSearchParams({ q, status, kind: kindFilter, partnerId: partnerFilter }));
  const partners = useAdminQuery<{ items: PartnerOption[] }>("/api/admin/partners");
  const items = query.data?.items ?? [];

  async function archive(campaign: Campaign) {
    const confirmed = await confirmAction({
      title: "Arquivar campanha?",
      description: `"${campaign.name}" sairá das campanhas ativas. Os cadastros atribuídos são mantidos.`,
      confirmLabel: "Arquivar",
      tone: "danger",
    });
    if (!confirmed) return;
    const res = await fetch("/api/admin/campaigns", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: campaign.id, name: campaign.name, slug: campaign.slug, kind: campaign.kind, source: campaign.source, medium: campaign.medium, status: "archived", partnerId: campaign.partnerId || "", notes: campaign.notes }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) { notify.error(data?.error || "Não foi possível arquivar a campanha."); return; }
    notify.success("Campanha arquivada.");
    void query.refresh();
  }

  function edit(campaign: Campaign) {
    setEditingId(campaign.id);
    setSlugTouched(Boolean(campaign.slug));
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
    document.getElementById("campaign-form-title")?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => document.getElementById("campaign-name")?.focus(), 150);
  }
  function reset() {
    setEditingId(null);
    setSlugTouched(false);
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
          <h2 id="campaign-form-title" className="scroll-mt-24 font-heading text-xl font-bold">{editingId ? "Editar campanha" : "Nova campanha"}</h2>
          <p className="text-sm text-[#533827]/75">
            O identificador da campanha é enviado em <code>utm_campaign</code> e usado na atribuição first-touch do cadastro.
          </p>
          <form onSubmit={save} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <label className="grid gap-1 text-sm font-semibold">Nome<input id="campaign-name" className={input} value={form.name} onChange={(e) => { const name = e.target.value; setForm((current) => ({ ...current, name, slug: slugTouched ? current.slug : slugify(name) })); }} required maxLength={120} /></label>
            <label className="grid gap-1 text-sm font-semibold">Identificador (utm_campaign)<input className={input} value={form.slug} onChange={(e) => { setSlugTouched(true); setForm({ ...form, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") }); }} required maxLength={80} placeholder="gerado a partir do nome" /></label>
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
          <h2 className="font-heading text-xl font-bold">Campanhas</h2>
          <p className="text-sm text-[#533827]/75">Identificadores UTM e vínculo com parceiro. A atribuição agregada fica em <strong>Afiliados</strong>.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="grid gap-1 text-sm font-semibold">Busca<input className={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome, identificador ou origem" /></label>
          <label className="grid gap-1 text-sm font-semibold">Status<select className={input} value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Todas</option>{Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label className="grid gap-1 text-sm font-semibold">Tipo<select className={input} value={kindFilter} onChange={(e) => setKindFilter(e.target.value)}><option value="">Todos</option>{Object.entries(kinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label className="grid gap-1 text-sm font-semibold">Parceiro<select className={input} value={partnerFilter} onChange={(e) => setPartnerFilter(e.target.value)}><option value="">Todos</option>{(partners.data?.items ?? []).map((partner) => <option key={partner.id} value={partner.id}>{partner.name}</option>)}</select></label>
        </div>
        <AdminDataTable
          caption="Campanhas cadastradas"
          rows={items}
          rowKey={(campaign)=>campaign.id}
          loading={query.loading}
          error={query.error}
          onRetry={()=>void query.refresh()}
          emptyMessage="Nenhuma campanha com estes filtros. Ajuste a busca ou crie uma nova campanha."
          columns={[
            { key:"campanha", label:"Campanha", render:(campaign)=><div><div className="font-semibold">{campaign.name}</div><div className="font-mono text-xs text-[#533827]/65">{campaign.slug}</div></div> },
            { key:"tipo", label:"Tipo", render:(campaign)=>kinds[campaign.kind] || campaign.kind },
            { key:"parceiro", label:"Parceiro", render:(campaign)=>campaign.partner?.name || "—" },
            { key:"cadastros", label:"Cadastros", render:(campaign)=>campaign._count?.leads ?? 0 },
            { key:"status", label:"Status", render:(campaign)=><div>{statuses[campaign.status] || campaign.status}<div className="text-xs text-[#533827]/65">{formatDate.format(new Date(campaign.createdAt))}</div></div> },
          ]}
          actions={(campaign)=>can("affiliates.write") ? (
            <>
              <button type="button" className="rounded-full border border-[#533827]/20 px-2 py-1 text-xs font-semibold hover:bg-[#FAF7F2]" onClick={() => edit(campaign)}>Editar</button>
              {campaign.status !== "archived" && <button type="button" className="rounded-full border border-[#533827]/20 px-2 py-1 text-xs font-semibold hover:bg-[#FAF7F2]" onClick={() => void archive(campaign)}>Arquivar</button>}
            </>
          ) : null}
        />
      </section>

    </div>
  );
}
