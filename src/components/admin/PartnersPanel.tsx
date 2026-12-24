"use client";
import { useState } from "react";
import { useAdminAccess } from "./AdminAccess";
import { panel, input, formatDate } from "./shared";
import { QueryStatus, useAdminQuery } from "./useAdminQuery";
import { notify } from "@/lib/toast";
import { useBrowserOrigin } from "@/lib/use-browser-origin";
import SectionTabs from "@/components/SectionTabs";
import { slugify } from "@/lib/slug";
import { confirmAction } from "@/components/ConfirmDialog";

type Partner = { id:string; slug:string; name:string; category:string; city:string; state:string; status:string; referralCode:string; ownerUserId?:string|null; owner?:{id:string;nome:string}|null; whatsapp:string; website:string; startedAt?:string|null; contactName:string; internalNotes:string; legalName:string; cnpj:string; logoUrl:string; description:string; address:string; phone:string; instagram:string; openingHours:string; _count?:{benefits:number;redemptions:number;tagBatches:number;commissions?:number;acquisitionLeads?:number} };
type Page = { items: Partner[]; total:number };
type PartnerReport = {
  partner: { id:string; name:string; status:string; referralCode:string; createdAt?:string };
  leads: { total:number; last30Days:number; bySource:{source:string;count:number}[]; byCampaign:{campaignId:string|null;campaignName:string;count:number}[] };
  redemptions: { total:number; last30Days:number };
  benefits: { total:number; active:number };
  campaigns: { id:string; name:string; slug:string; status:string; kind:string }[];
  tags: { batches:number; total:number; byStatus:{status:string;count:number}[] };
};
const empty = { name:"", slug:"", legalName:"", cnpj:"", category:"", logoUrl:"", description:"", city:"", state:"", address:"", phone:"", whatsapp:"", website:"", instagram:"", openingHours:"", status:"draft", startedAt:"", contactName:"", internalNotes:"", referralCode:"", ownerUserId:"" };
const statuses: Record<string,string> = { draft:"Rascunho", active:"Ativo", suspended:"Suspenso", archived:"Arquivado" };

export default function PartnersPanel(){
  const can = useAdminAccess();
  const [q,setQ]=useState(""); const [status,setStatus]=useState("");
  const [form,setForm]=useState<any>(empty);
  const [editingId,setEditingId]=useState<string|null>(null);
  const [report,setReport]=useState<PartnerReport|null>(null);
  const [reportBusy,setReportBusy]=useState<string|null>(null);
  const [activeTab,setActiveTab]=useState("lista");
  const [slugTouched,setSlugTouched]=useState(false);
  const [formSnapshot,setFormSnapshot]=useState(()=>JSON.stringify(empty));
  const formDirty = JSON.stringify(form) !== formSnapshot;
  async function requestTabChange(next: string) {
    if (next === activeTab) return;
    if (activeTab === "cadastro" && formDirty) {
      const confirmed = await confirmAction({
        title: "Descartar alterações?",
        description: "O cadastro em edição tem alterações não salvas. Trocar de aba vai descartá-las.",
        confirmLabel: "Descartar e continuar",
        tone: "danger",
      });
      if (!confirmed) return;
      reset();
    }
    setActiveTab(next);
  }
  const [ownerQ,setOwnerQ]=useState("");
  const ownerUsers = useAdminQuery<{items:{id:string;nome:string;email:string}[]}>("/api/admin/affiliates/users?q="+encodeURIComponent(ownerQ));
  const query = useAdminQuery<Page>("/api/admin/partners?"+new URLSearchParams({q,status}));
  const items = query.data?.items ?? [];
  async function openReport(p:Partner){
    setReportBusy(p.id);
    try {
      const res = await fetch("/api/admin/partners/"+p.id+"/report",{cache:"no-store"});
      const data = await res.json().catch(()=>null);
      if(!res.ok){ notify.error(data?.error || "Não foi possível carregar o relatório."); return; }
      setReport(data as PartnerReport); setActiveTab("relatorio");
    } finally { setReportBusy(null); }
  }
  async function downloadQr(p:Partner){
    const link = origin+"/cadastro?ref="+encodeURIComponent(p.referralCode);
    try {
      const qr = await import("qrcode");
      const dataUrl = await qr.toDataURL(link, { width: 640, margin: 2 });
      const anchor = document.createElement("a");
      anchor.href = dataUrl;
      anchor.download = "qrcode-"+p.slug+".png";
      anchor.click();
      notify.success("QR Code gerado.");
    } catch {
      notify.error("Não foi possível gerar o QR Code.");
    }
  }
  function edit(p:Partner){ setEditingId(p.id); setSlugTouched(Boolean(p.slug)); const nextForm = { ...empty, ...p, ownerUserId: p.ownerUserId || "", startedAt: p.startedAt ? String(p.startedAt).slice(0,10) : "" }; setForm(nextForm); setFormSnapshot(JSON.stringify(nextForm)); setActiveTab("cadastro"); }
  function reset(){ setEditingId(null); setSlugTouched(false); setForm(empty); setFormSnapshot(JSON.stringify(empty)); }
  async function save(e:React.FormEvent){ e.preventDefault();
    const url = editingId ? "/api/admin/partners/"+editingId : "/api/admin/partners";
    const method = editingId ? "PATCH" : "POST";
    const res = await fetch(url,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(form)});
    const data = await res.json().catch(()=>null);
    if(!res.ok){ notify.error(data?.error || "Não foi possível salvar o parceiro."); return; }
    notify.success(editingId?"Parceiro atualizado.":"Parceiro criado."); reset(); setActiveTab("lista"); void query.refresh();
  }
  function copy(text:string){ navigator.clipboard?.writeText(text).then(()=>notify.success("Copiado.")).catch(()=>notify.error("Não foi possível copiar.")); }
  const origin = useBrowserOrigin();
  return <div className="space-y-4">
    <QueryStatus {...query}/>
    <SectionTabs idPrefix="parceiros-admin" ariaLabel="Seções de parceiros" tabs={[{id:"lista",label:"Parceiros"},{id:"cadastro",label:"Cadastro"},{id:"relatorio",label:"Relatório"}]} activeId={activeTab} onChange={(next)=>void requestTabChange(next)} />
    <div role="tabpanel" id="parceiros-admin-panel-cadastro" aria-labelledby="parceiros-admin-tab-cadastro" hidden={activeTab!=="cadastro"}>
    {can("partners.write") ? <section className={panel+" space-y-3"}>
      <h2 className="font-heading text-xl font-bold">{editingId?"Editar parceiro":"Novo parceiro"}</h2>
      <form onSubmit={save} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <label className="grid gap-1 text-sm font-semibold">Nome comercial<input className={input} value={form.name} onChange={e=>{ const name=e.target.value; setForm((current:any)=>({...current,name,slug: slugTouched ? current.slug : slugify(name)})); }} required maxLength={120}/></label>
        <label className="grid gap-1 text-sm font-semibold">Slug/URL<input className={input} value={form.slug} onChange={e=>{ setSlugTouched(true); setForm({...form,slug:e.target.value.toLowerCase().replace(/[^a-z0-9-]/g,"")}); }} placeholder="gerado a partir do nome"/></label>
        <label className="grid gap-1 text-sm font-semibold">Categoria<input className={input} value={form.category} onChange={e=>setForm({...form,category:e.target.value})} placeholder="Pet shop, clínica, banho e tosa..."/></label>
        <label className="grid gap-1 text-sm font-semibold">Status<select className={input} value={form.status} onChange={e=>setForm({...form,status:e.target.value})}>{Object.entries(statuses).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
        <label className="grid gap-1 text-sm font-semibold">Cidade<input className={input} value={form.city} onChange={e=>setForm({...form,city:e.target.value})}/></label>
        <label className="grid gap-1 text-sm font-semibold">UF<input className={input} value={form.state} onChange={e=>setForm({...form,state:e.target.value.toUpperCase()})} maxLength={2}/></label>
        <label className="grid gap-1 text-sm font-semibold">WhatsApp<input className={input} value={form.whatsapp} onChange={e=>setForm({...form,whatsapp:e.target.value})}/></label>
        <label className="grid gap-1 text-sm font-semibold">Telefone<input className={input} value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></label>
        <label className="grid gap-1 text-sm font-semibold">Site<input className={input} value={form.website} onChange={e=>setForm({...form,website:e.target.value})} placeholder="https://..."/></label>
        <label className="grid gap-1 text-sm font-semibold">Instagram<input className={input} value={form.instagram} onChange={e=>setForm({...form,instagram:e.target.value})}/></label>
        <label className="grid gap-1 text-sm font-semibold">Código de indicação<input className={input} value={form.referralCode} onChange={e=>setForm({...form,referralCode:e.target.value.toUpperCase()})} placeholder="Gerado automaticamente se vazio"/></label>
        <label className="grid gap-1 text-sm font-semibold">Responsável (conta do parceiro)
          <input className={input} value={ownerQ} onChange={e=>setOwnerQ(e.target.value)} placeholder="Buscar tutor por nome ou e-mail"/>
          <select className={input} value={form.ownerUserId || ""} onChange={e=>setForm({...form,ownerUserId:e.target.value})}>
            <option value="">Sem conta vinculada</option>
            {(ownerUsers.data?.items ?? []).map(u=><option key={u.id} value={u.id}>{u.nome || "Sem nome"} · {u.email}</option>)}
          </select>
          {form.ownerUserId && (
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-[#F8ECE3] px-2 py-1 text-xs font-semibold text-[#934620]">
              {(ownerUsers.data?.items ?? []).find(u=>u.id===form.ownerUserId)?.nome || "Conta vinculada"}
              <button type="button" aria-label="Desvincular responsável" onClick={()=>setForm({...form,ownerUserId:""})}>×</button>
            </span>
          )}
          <span className="text-xs font-normal text-[#533827]/65">Quem tem a conta vinculada acessa a área de afiliado em /afiliados.</span>
        </label>
        <label className="grid gap-1 text-sm font-semibold">Início da parceria<input className={input} type="date" value={form.startedAt} onChange={e=>setForm({...form,startedAt:e.target.value})}/></label>
        <label className="grid gap-1 text-sm font-semibold sm:col-span-2 xl:col-span-3">Descrição<input className={input} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} maxLength={2000}/></label>
        <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Endereço comercial<input className={input} value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/></label>
        <label className="grid gap-1 text-sm font-semibold">Horários<input className={input} value={form.openingHours} onChange={e=>setForm({...form,openingHours:e.target.value})}/></label>
        <label className="grid gap-1 text-sm font-semibold">Responsável comercial<input className={input} value={form.contactName} onChange={e=>setForm({...form,contactName:e.target.value})}/></label>
        <label className="grid gap-1 text-sm font-semibold">Razão social<input className={input} value={form.legalName} onChange={e=>setForm({...form,legalName:e.target.value})}/></label>
        <label className="grid gap-1 text-sm font-semibold">CNPJ<input className={input} value={form.cnpj} onChange={e=>setForm({...form,cnpj:e.target.value})}/></label>
        <label className="grid gap-1 text-sm font-semibold sm:col-span-2 xl:col-span-3">Observações internas<input className={input} value={form.internalNotes} onChange={e=>setForm({...form,internalNotes:e.target.value})} maxLength={4000}/></label>
        <div className="flex items-end gap-2"><button className="club-button club-button-primary" type="submit">{editingId?"Salvar":"Criar parceiro"}</button>{editingId && <button type="button" className="club-button club-button-secondary" onClick={reset}>Cancelar</button>}</div>
      </form>
    </section> : <section className={panel}><p className="text-sm text-[#533827]/70">Seu perfil pode consultar parceiros, mas não editar o cadastro.</p></section>}
    </div>
    <div role="tabpanel" id="parceiros-admin-panel-lista" aria-labelledby="parceiros-admin-tab-lista" hidden={activeTab!=="lista"}>
    <section className={panel+" space-y-3"}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="font-heading text-xl font-bold">Parceiros</h2><p className="text-sm text-[#533827]/75">Cadastro e gestão comercial. Dados internos não são exibidos aos tutores.</p></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-semibold">Busca<input className={input} value={q} onChange={e=>setQ(e.target.value)} placeholder="Nome, cidade, categoria, código"/></label>
        <label className="grid gap-1 text-sm font-semibold">Status<select className={input} value={status} onChange={e=>setStatus(e.target.value)}><option value="">Todos</option>{Object.entries(statuses).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
      </div>
      <div className="overflow-auto">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead><tr className="border-b border-[#533827]/10 text-xs uppercase tracking-wide text-[#533827]/65"><th className="py-2 pr-2">Parceiro</th><th className="py-2 pr-2">Status</th><th className="py-2 pr-2">Local/Categoria</th><th className="py-2 pr-2">Indicação</th><th className="py-2 pr-2">Uso</th><th className="py-2">Ações</th></tr></thead>
          <tbody>
            {items.map(p=>{ const link = origin+"/cadastro?ref="+encodeURIComponent(p.referralCode); return <tr key={p.id} className="border-b border-[#533827]/8 align-top">
              <td className="py-2 pr-2"><div className="font-semibold">{p.name}</div><div className="text-xs text-[#533827]/65">{p.contactName || p.owner?.nome || "Sem responsável"}</div>{p.owner && <div className="text-xs text-[#533827]/65">Conta: {p.owner.nome}</div>}</td>
              <td className="py-2 pr-2">{statuses[p.status]||p.status}</td>
              <td className="py-2 pr-2"><div>{[p.city,p.state].filter(Boolean).join(" - ") || "?"}</div><div className="text-xs text-[#533827]/65">{p.category || "?"}</div></td>
              <td className="py-2 pr-2"><div className="font-mono text-xs">{p.referralCode}</div><button type="button" className="mt-1 text-xs underline" onClick={()=>copy(link)}>Copiar link</button></td>
              <td className="py-2 pr-2 text-xs text-[#533827]/75">{p._count?.acquisitionLeads||0} cadastros · {p._count?.commissions||0} comissões · {p._count?.benefits||0} benefícios · {p._count?.redemptions||0} resgates · {p._count?.tagBatches||0} lotes</td>
              <td className="py-2"><div className="flex flex-wrap gap-2">{can("partners.write") && <button type="button" className="rounded-full border border-[#533827]/20 px-2 py-1 text-xs font-semibold hover:bg-[#FAF7F2]" onClick={()=>edit(p)}>Editar</button>}<button type="button" className="rounded-full border border-[#533827]/20 px-2 py-1 text-xs font-semibold hover:bg-[#FAF7F2]" onClick={()=>copy(p.referralCode)}>Copiar código</button><button type="button" disabled={reportBusy===p.id} className="rounded-full border border-[#533827]/20 px-2 py-1 text-xs font-semibold hover:bg-[#FAF7F2] disabled:opacity-60" onClick={()=>void openReport(p)}>{reportBusy===p.id?"Carregando…":"Relatório"}</button><button type="button" className="rounded-full border border-[#533827]/20 px-2 py-1 text-xs font-semibold hover:bg-[#FAF7F2]" onClick={()=>void downloadQr(p)}>Baixar QR</button></div></td>
            </tr>; })}
            {items.length===0 && <tr><td colSpan={6} className="py-6 text-sm text-[#533827]/70">Nenhum parceiro encontrado.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
    </div>
    <div role="tabpanel" id="parceiros-admin-panel-relatorio" aria-labelledby="parceiros-admin-tab-relatorio" hidden={activeTab!=="relatorio"}>
    {report ? <section className={panel+" space-y-3"}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-bold">Relatório: {report.partner.name}</h2>
          <p className="text-sm text-[#533827]/75">Dados agregados, sem informações pessoais de tutores.</p>
        </div>
        <button type="button" className="club-button club-button-secondary" onClick={()=>setReport(null)}>Fechar</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[#533827]/10 p-3"><p className="text-xs uppercase tracking-wide text-[#533827]/65">Cadastros atribuídos</p><p className="font-heading text-2xl font-bold">{report.leads.total}</p><p className="text-xs text-[#533827]/70">{report.leads.last30Days} nos últimos 30 dias</p></div>
        <div className="rounded-xl border border-[#533827]/10 p-3"><p className="text-xs uppercase tracking-wide text-[#533827]/65">Resgates de benefícios</p><p className="font-heading text-2xl font-bold">{report.redemptions.total}</p><p className="text-xs text-[#533827]/70">{report.redemptions.last30Days} nos últimos 30 dias</p></div>
        <div className="rounded-xl border border-[#533827]/10 p-3"><p className="text-xs uppercase tracking-wide text-[#533827]/65">Benefícios</p><p className="font-heading text-2xl font-bold">{report.benefits.active}/{report.benefits.total}</p><p className="text-xs text-[#533827]/70">ativos / total</p></div>
        <div className="rounded-xl border border-[#533827]/10 p-3"><p className="text-xs uppercase tracking-wide text-[#533827]/65">Tags</p><p className="font-heading text-2xl font-bold">{report.tags.total}</p><p className="text-xs text-[#533827]/70">{report.tags.batches} lotes</p></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <h3 className="font-semibold">Origem dos cadastros</h3>
          <ul className="mt-1 space-y-1 text-sm text-[#533827]/85">
            {report.leads.bySource.length===0 && <li className="text-[#533827]/65">Sem origens registradas.</li>}
            {report.leads.bySource.map(item=><li key={item.source} className="flex justify-between gap-3"><span>{item.source}</span><strong>{item.count}</strong></li>)}
          </ul>
        </div>
        <div>
          <h3 className="font-semibold">Campanhas</h3>
          <ul className="mt-1 space-y-1 text-sm text-[#533827]/85">
            {report.leads.byCampaign.length===0 && <li className="text-[#533827]/65">Sem campanhas atribuídas.</li>}
            {report.leads.byCampaign.map(item=><li key={item.campaignName} className="flex justify-between gap-3"><span>{item.campaignName}</span><strong>{item.count}</strong></li>)}
          </ul>
        </div>
      </div>
      {report.tags.byStatus.length>0 && <div>
        <h3 className="font-semibold">Tags por status</h3>
        <ul className="mt-1 flex flex-wrap gap-2 text-xs">
          {report.tags.byStatus.map(item=><li key={item.status} className="rounded-full border border-[#533827]/15 px-2 py-1">{item.status}: <strong>{item.count}</strong></li>)}
        </ul>
      </div>}
    </section> : <section className={panel}><p className="text-sm text-[#533827]/70">Use “Relatório” na lista de parceiros para ver os dados agregados.</p></section>}
    </div>
  </div>;
}
