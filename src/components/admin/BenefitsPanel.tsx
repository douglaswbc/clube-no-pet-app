"use client";
import { useState } from "react";
import { useAdminAccess } from "./AdminAccess";
import { panel, input, Pagination } from "./shared";
import { QueryStatus, useAdminQuery } from "./useAdminQuery";
import AdminDataTable from "./AdminDataTable";
import { notify } from "@/lib/toast";

type Partner = { id:string; name:string; status:string };
type Benefit = { id:string; partnerId:string; title:string; description:string; rules:string; benefitType:string; discountPercent:number|null; discountValueCents:number|null; promoCode:string; eligiblePlans:string; city:string; state:string; startsAt?:string|null; endsAt?:string|null; quantityTotal:number|null; limitPerUser:number; status:string; partner?:Partner; _count?:{redemptions:number} };
type Page = { items: Benefit[]; total:number; page:number; pageSize:number; totalPages:number; partners: Partner[]; plans?: {id:string;slug:string;name:string}[] };
const empty:any = { partnerId:"", title:"", description:"", rules:"", benefitType:"discount_percent", discountPercent:"", discountValueCents:"", promoCode:"", eligiblePlans:"all", city:"", state:"", startsAt:"", endsAt:"", quantityTotal:"", limitPerUser:1, status:"draft" };
const statuses: Record<string,string> = { draft:"Rascunho", active:"Ativo", inactive:"Inativo", expired:"Expirado", archived:"Arquivado" };
function rowsError(query: { error: string }) { return query.error; }

export default function BenefitsPanel(){
  const can = useAdminAccess();
  const [q,setQ]=useState(""); const [status,setStatus]=useState(""); const [page,setPage]=useState(1);
  const [form,setForm]=useState<any>(empty);
  const [editingId,setEditingId]=useState<string|null>(null);
  const query = useAdminQuery<Page>("/api/admin/benefits?"+new URLSearchParams({q,status,page:String(page)}));
  const items=query.data?.items??[]; const partners=query.data?.partners??[]; const plans=query.data?.plans??[];
  const eligibleSlugs: string[] = String(form.eligiblePlans || "all").split(",").map((s:string)=>s.trim()).filter(Boolean);
  function toggleEligible(slug: string, checked: boolean) {
    if (slug === "all") { setForm({...form, eligiblePlans: checked ? "all" : ""}); return; }
    const next = new Set(eligibleSlugs.filter(s=>s!=="all"));
    if (checked) next.add(slug); else next.delete(slug);
    setForm({...form, eligiblePlans: next.size ? [...next].join(",") : "all"});
  }
  function edit(b:Benefit){ setEditingId(b.id); setForm({ ...empty, ...b, startsAt:b.startsAt?String(b.startsAt).slice(0,10):"", endsAt:b.endsAt?String(b.endsAt).slice(0,10):"", discountPercent:b.discountPercent??"", discountValueCents:b.discountValueCents??"", quantityTotal:b.quantityTotal??"" }); }
  function reset(){ setEditingId(null); setForm(empty); }
  async function save(e:React.FormEvent){ e.preventDefault();
    const payload={...form, discountPercent: form.discountPercent===""?null:Number(form.discountPercent), discountValueCents: form.discountValueCents===""?null:Number(form.discountValueCents), quantityTotal: form.quantityTotal===""?null:Number(form.quantityTotal), limitPerUser:Number(form.limitPerUser||1)};
    const url = editingId?"/api/admin/benefits/"+editingId:"/api/admin/benefits";
    const res = await fetch(url,{method:editingId?"PATCH":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    const data=await res.json().catch(()=>null);
    if(!res.ok){ notify.error(data?.error||"Não foi possível salvar."); return; }
    notify.success(editingId?"Benefício atualizado.":"Benefício criado."); reset(); void query.refresh();
  }
  return <div className="space-y-4">
    <QueryStatus {...query}/>
    {can("benefits.write") && <section className={panel+" space-y-3"}>
      <h2 className="font-heading text-xl font-bold">{editingId?"Editar benefício":"Novo benefício"}</h2>
      <form onSubmit={save} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <label className="grid gap-1 text-sm font-semibold">Parceiro<select className={input} value={form.partnerId} onChange={e=>setForm({...form,partnerId:e.target.value})} required><option value="">Selecione</option>{partners.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label className="grid gap-1 text-sm font-semibold">Título<input className={input} value={form.title} onChange={e=>setForm({...form,title:e.target.value})} required maxLength={140}/></label>
        <label className="grid gap-1 text-sm font-semibold">Tipo<select className={input} value={form.benefitType} onChange={e=>setForm({...form,benefitType:e.target.value})}><option value="discount_percent">Desconto %</option><option value="discount_fixed">Desconto fixo (centavos)</option><option value="coupon">Cupom</option><option value="special_offer">Oferta especial</option><option value="plan">Por plano</option><option value="regional">Regional</option></select></label>
        <label className="grid gap-1 text-sm font-semibold">Status<select className={input} value={form.status} onChange={e=>setForm({...form,status:e.target.value})}>{Object.entries(statuses).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
        {form.benefitType==="discount_percent" && <label className="grid gap-1 text-sm font-semibold">Desconto %<input className={input} type="number" min={0} max={100} value={form.discountPercent} onChange={e=>setForm({...form,discountPercent:e.target.value})}/></label>}
        {form.benefitType==="discount_fixed" && <label className="grid gap-1 text-sm font-semibold">Desconto (centavos)<input className={input} type="number" min={0} value={form.discountValueCents} onChange={e=>setForm({...form,discountValueCents:e.target.value})}/></label>}
        {form.benefitType==="coupon" && <label className="grid gap-1 text-sm font-semibold">Cupom<input className={input} value={form.promoCode} onChange={e=>setForm({...form,promoCode:e.target.value})}/></label>}
        <fieldset className="grid gap-1 text-sm font-semibold sm:col-span-2"><legend>Planos elegíveis</legend>
          <label className="flex min-h-11 items-center gap-2 font-normal"><input type="checkbox" checked={eligibleSlugs.includes("all")} onChange={e=>toggleEligible("all",e.target.checked)}/> Todos os planos</label>
          {plans.map(plan=>(
            <label key={plan.id} className="flex min-h-11 items-center gap-2 font-normal"><input type="checkbox" checked={eligibleSlugs.includes(plan.slug)} onChange={e=>toggleEligible(plan.slug,e.target.checked)}/> {plan.name} <span className="font-mono text-xs text-[#533827]/60">({plan.slug})</span></label>
          ))}
        </fieldset>
        <label className="grid gap-1 text-sm font-semibold">Limite por usuário<input className={input} type="number" min={1} value={form.limitPerUser} onChange={e=>setForm({...form,limitPerUser:e.target.value})}/></label>
        <label className="grid gap-1 text-sm font-semibold">Quantidade total<input className={input} type="number" min={0} value={form.quantityTotal} onChange={e=>setForm({...form,quantityTotal:e.target.value})}/></label>
        <label className="grid gap-1 text-sm font-semibold">Início<input className={input} type="date" value={form.startsAt} onChange={e=>setForm({...form,startsAt:e.target.value})}/></label>
        <label className="grid gap-1 text-sm font-semibold">Fim<input className={input} type="date" value={form.endsAt} onChange={e=>setForm({...form,endsAt:e.target.value})}/></label>
        <label className="grid gap-1 text-sm font-semibold">Cidade<input className={input} value={form.city} onChange={e=>setForm({...form,city:e.target.value})}/></label>
        <label className="grid gap-1 text-sm font-semibold">UF<input className={input} value={form.state} onChange={e=>setForm({...form,state:e.target.value.toUpperCase()})} maxLength={2}/></label>
        <label className="grid gap-1 text-sm font-semibold sm:col-span-2 xl:col-span-3">Descrição<input className={input} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} maxLength={2000}/></label>
        <label className="grid gap-1 text-sm font-semibold sm:col-span-2 xl:col-span-3">Regras<input className={input} value={form.rules} onChange={e=>setForm({...form,rules:e.target.value})} maxLength={4000}/></label>
        <div className="rounded-xl border border-[#533827]/10 bg-[#FAF7F2] p-3 text-sm sm:col-span-2 xl:col-span-3" aria-label="Prévia para o tutor">
          <p className="text-xs font-bold uppercase tracking-wide text-[#533827]/60">Prévia para o tutor</p>
          <p className="mt-1 font-heading font-bold">{form.title || "Título do benefício"}</p>
          <p className="text-xs text-[#533827]/70">{partners.find(p=>p.id===form.partnerId)?.name || "Parceiro"} · {eligibleSlugs.includes("all") ? "Todos os planos" : eligibleSlugs.join(", ") || "Nenhum plano"}</p>
          {form.description && <p className="mt-1">{form.description}</p>}
          {form.benefitType==="discount_percent" && form.discountPercent!=="" && <p className="mt-1 font-semibold">{form.discountPercent}% de desconto</p>}
          {form.benefitType==="discount_fixed" && form.discountValueCents!=="" && <p className="mt-1 font-semibold">Desconto de {(Number(form.discountValueCents)/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"})}</p>}
          {form.benefitType==="coupon" && form.promoCode && <p className="mt-1 font-mono font-semibold">Cupom {form.promoCode}</p>}
          {form.rules && <p className="mt-1 text-xs text-[#533827]/70">{form.rules}</p>}
        </div>
        <div className="flex items-end gap-2"><button className="club-button club-button-primary" type="submit">{editingId?"Salvar":"Criar benefício"}</button>{editingId && <button type="button" className="club-button club-button-secondary" onClick={reset}>Cancelar</button>}</div>
      </form>
    </section>}
    <section className={panel+" space-y-3"}>
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-heading text-xl font-bold">Benefícios</h2><p className="text-sm text-[#533827]/75">Benefícios só devem ser publicados com parceiro real e condições confirmadas.</p></div></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-semibold">Busca<input className={input} value={q} onChange={e=>{setQ(e.target.value); setPage(1);}} placeholder="Título, parceiro, cupom"/></label>
        <label className="grid gap-1 text-sm font-semibold">Status<select className={input} value={status} onChange={e=>{setStatus(e.target.value); setPage(1);}}><option value="">Todos</option>{Object.entries(statuses).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
      </div>
      <AdminDataTable
        caption="Benefícios cadastrados"
        rows={items}
        rowKey={(b)=>b.id}
        loading={query.loading}
        error={rowsError(query)}
        onRetry={()=>void query.refresh()}
        emptyMessage="Nenhum benefício com estes filtros. Ajuste a busca ou crie um novo benefício."
        columns={[
          { key:"beneficio", label:"Benefício", render:(b)=><div><div className="font-semibold">{b.title}</div><div className="text-xs text-[#533827]/65">{b.benefitType}{b.promoCode? " · cupom "+b.promoCode:""}</div></div> },
          { key:"parceiro", label:"Parceiro", render:(b)=>b.partner?.name||"—" },
          { key:"status", label:"Status", render:(b)=>statuses[b.status]||b.status },
          { key:"elegibilidade", label:"Elegibilidade", mobile:false, render:(b)=><span className="text-xs text-[#533827]/75">{b.eligiblePlans||"all"}{b.city? " · "+b.city:""}{b.state?"/"+b.state:""}</span> },
          { key:"resgates", label:"Resgates", render:(b)=><>{b._count?.redemptions||0}{b.quantityTotal?(" / "+b.quantityTotal):""}</> },
        ]}
        actions={(b)=>can("benefits.write") ? <button type="button" className="rounded-full border border-[#533827]/20 px-2 py-1 text-xs font-semibold hover:bg-[#FAF7F2]" onClick={()=>edit(b)}>Editar</button> : null}
      />
      {query.data && <Pagination pagination={{page:query.data.page,total:query.data.total,totalPages:query.data.totalPages,pageSize:query.data.pageSize}} itemCountLabel={String(query.data.total) + " benefício(s)"} label="Paginação de benefícios" disabled={query.loading} onPageChange={setPage} />}
    </section>
  </div>;
}
