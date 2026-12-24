"use client";
import { useEffect, useState } from "react";
import { useAdminAccess } from "./AdminAccess";
import { panel, input } from "./shared";
import { notify } from "@/lib/toast";
import { slugify } from "@/lib/slug";

type Product = { id:string; slug:string; name:string; description:string; kind:string; status:string; priceCents:number; compareAtCents:number|null; currency:string; notes:string };

const empty = { name:"", slug:"", description:"", kind:"physical", status:"draft", priceCents:0, compareAtCents:"", notes:"" };

export default function ProductsPanel(){
  const can = useAdminAccess();
  const [items,setItems]=useState<Product[]>([]);
  const [form,setForm]=useState<any>(empty);
  const [slugTouched,setSlugTouched]=useState(false);
  const [loading,setLoading]=useState(true);
  const [originals,setOriginals]=useState<Record<string,string>>({});
  async function load(){ setLoading(true); const res=await fetch("/api/admin/products",{cache:"no-store"}); const data=await res.json().catch(()=>null); const list=data?.products||[]; setItems(list); setOriginals(Object.fromEntries(list.map((p:Product)=>[p.id,JSON.stringify(p)]))); setLoading(false); }
  function isChanged(p:Product){ return originals[p.id] !== undefined && JSON.stringify(p) !== originals[p.id]; }
  useEffect(()=>{ void load(); },[]);
  async function create(e:React.FormEvent){ e.preventDefault();
    const res=await fetch("/api/admin/products",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...form, priceCents:Number(form.priceCents), compareAtCents: form.compareAtCents===""? "": Number(form.compareAtCents)})});
    const data=await res.json().catch(()=>null);
    if(!res.ok){ notify.error(data?.error||"Não foi possível criar o produto."); return; }
    notify.success("Produto criado como rascunho/registro."); setForm(empty); setSlugTouched(false); void load();
  }
  async function save(p:Product){
    const res=await fetch("/api/admin/products/"+p.id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(p)});
    const data=await res.json().catch(()=>null);
    if(!res.ok){ notify.error(data?.error||"Não foi possível salvar."); return; }
    notify.success("Produto atualizado."); void load();
  }
  function set(id:string, key:keyof Product, value:any){ setItems(curr=>curr.map(i=>{ if(i.id!==id) return i; const next={...i,[key]:value}; if(key==="name" && (!i.slug || i.slug===slugify(i.name))) next.slug=slugify(value); return next; })); }
  return <div className="space-y-4">
    {can("products.write") && <section className={panel + " space-y-3"}>
      <h2 className="font-heading text-xl font-bold">Novo produto/oferta (rascunho)</h2>
      <p className="text-sm text-[#533827]/80">Cadastre ofertas iniciais como rascunho. Não publique sem validar custo, embalagem, frete, impostos, taxas, Comissões e margem.</p>
      <form onSubmit={create} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <label className="grid gap-1 text-sm font-semibold">Nome<input className={input} value={form.name} onChange={e=>{ const name=e.target.value; setForm((current:any)=>({...current,name,slug: slugTouched ? current.slug : slugify(name)})); }} required maxLength={120}/></label>
        <label className="grid gap-1 text-sm font-semibold">Slug<input className={input} value={form.slug} onChange={e=>{ setSlugTouched(true); setForm({...form,slug:e.target.value.toLowerCase().replace(/[^a-z0-9-]/g,"")}); }} required maxLength={120} placeholder="gerado a partir do nome"/></label>
        <label className="grid gap-1 text-sm font-semibold">Tipo<select className={input} value={form.kind} onChange={e=>setForm({...form,kind:e.target.value})}><option value="physical">Físico</option><option value="digital">Digital</option><option value="service">Serviço</option></select></label>
        <label className="grid gap-1 text-sm font-semibold">Status<select className={input} value={form.status} onChange={e=>setForm({...form,status:e.target.value})}><option value="draft">Rascunho</option><option value="active">Ativo</option><option value="archived">Arquivado</option></select></label>
        <label className="grid gap-1 text-sm font-semibold">Preço (centavos BRL)<input className={input} type="number" min={0} value={form.priceCents} onChange={e=>setForm({...form,priceCents:e.target.value})}/></label>
        <label className="grid gap-1 text-sm font-semibold">Preço comparativo (centavos)<input className={input} type="number" min={0} value={form.compareAtCents} onChange={e=>setForm({...form,compareAtCents:e.target.value})} placeholder="opcional"/></label>
        <label className="grid gap-1 text-sm font-semibold sm:col-span-2 xl:col-span-3">Descrição<textarea className={input + " min-h-[90px] py-2"} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} maxLength={1000}/></label>
        <label className="grid gap-1 text-sm font-semibold sm:col-span-2 xl:col-span-3">Observações internas<textarea className={input + " min-h-[70px] py-2"} value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} maxLength={1000}/></label>
        <div><button className="club-button club-button-primary" type="submit">Criar produto</button></div>
      </form>
    </section>}

    <section className={panel + " space-y-3"}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-bold">Produtos e ofertas</h2>
          <p className="text-sm text-[#533827]/75">Valores sugeridos da Fase 5 devem permanecer como rascunho até validação comercial completa.</p>
        </div>
        {can("products.write") && <button type="button" className="club-button club-button-secondary" onClick={async()=>{ 
          const presets=[
            {name:"Tag inteligente", slug:"tag-inteligente", description:"Tag física com QR Code/NFC para identificação do pet.", kind:"physical", status:"draft", priceCents:3990, notes:"Hipótese comercial. Validar custo, embalagem, frete, impostos, taxas, Comissões e margem."},
            {name:"Tag + 1 ano de Proteção Plus", slug:"tag-protecao-plus-1-ano", description:"Tag inteligente com 1 ano de Proteção Plus.", kind:"physical", status:"draft", priceCents:11990, notes:"Hipótese comercial. Validar composição do pacote e margem."},
            {name:"Coleira com tag", slug:"coleira-com-tag", description:"Coleira artesanal com tag inteligente.", kind:"physical", status:"draft", priceCents:7990, notes:"Faixa inicial sugerida: R$ 79,90 a R$ 129,90. Ajustar por variação/custo."},
            {name:"Renovação anual Proteção Plus", slug:"renovacao-anual-protecao-plus", description:"Renovação anual do plano Proteção Plus.", kind:"service", status:"draft", priceCents:9700, notes:"Hipótese comercial. Validar preço final e operação de renovação."}
          ];
          for(const p of presets){ await fetch('/api/admin/products',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)}); }
          notify.success('Ofertas sugeridas criadas como rascunho (se os slugs ainda não existiam).'); void load();
        }}>Criar ofertas sugeridas (rascunho)</button>}
      </div>
      {loading ? <p className="text-sm text-[#533827]/70">Carregando...</p> : (
        <div className="space-y-3">
          {items.length===0 && <p className="text-sm text-[#533827]/70">Nenhum produto cadastrado.</p>}
          {items.map(p => (
            <div key={p.id} className="rounded-xl border border-[#533827]/10 p-3">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <label className="grid gap-1 text-sm font-semibold">Nome<input className={input} value={p.name} onChange={e=>set(p.id,"name",e.target.value)} disabled={!can("products.write")}/></label>
                <label className="grid gap-1 text-sm font-semibold">Slug<input className={input} value={p.slug} onChange={e=>set(p.id,"slug",e.target.value)} disabled={!can("products.write")}/></label>
                <label className="grid gap-1 text-sm font-semibold">Status<select className={input} value={p.status} onChange={e=>set(p.id,"status",e.target.value)} disabled={!can("products.write")}><option value="draft">Rascunho</option><option value="active">Ativo</option><option value="archived">Arquivado</option></select></label>
                <label className="grid gap-1 text-sm font-semibold">Preço (centavos)<input className={input} type="number" min={0} value={p.priceCents} onChange={e=>set(p.id,"priceCents",Number(e.target.value))} disabled={!can("products.write")}/></label>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-sm font-semibold">Descrição<textarea className={input + " min-h-[70px] py-2"} value={p.description} onChange={e=>set(p.id,"description",e.target.value)} disabled={!can("products.write")}/></label>
                <label className="grid gap-1 text-sm font-semibold">Observações internas<textarea className={input + " min-h-[70px] py-2"} value={p.notes} onChange={e=>set(p.id,"notes",e.target.value)} disabled={!can("products.write")}/></label>
              </div>
              {isChanged(p) && <p role="status" className="mt-2 inline-block rounded-full bg-[#F8ECE3] px-2 py-0.5 text-[11px] font-bold text-[#934620]">Alterado</p>}
              {can("products.write") && <div className="mt-3"><button type="button" className="club-button club-button-secondary" disabled={!isChanged(p)} onClick={()=>void save(p)}>Salvar</button></div>}
            </div>
          ))}
        </div>
      )}
    </section>
  </div>;
}
