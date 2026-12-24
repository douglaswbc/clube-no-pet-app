"use client";
import { useEffect, useState } from "react";
import { notify } from "@/lib/toast";
import { confirmAction } from "@/components/ConfirmDialog";

type Benefit = { id:string; title:string; description:string; rules:string; benefitType:string; discountPercent:number|null; discountValueCents:number|null; promoCode:string; eligiblePlans:string; city:string; state:string; startsAt?:string|null; endsAt?:string|null; quantityTotal:number|null; quantityUsed:number; limitPerUser:number; partner:{name:string;category:string;city:string;state:string;website:string;whatsapp:string;phone:string;openingHours:string;description:string} };

export default function BeneficiosTab(){
  const [items,setItems]=useState<Benefit[]>([]);
  const [loading,setLoading]=useState(true);
  const [city,setCity]=useState("");
  const [category,setCategory]=useState("");
  const [redeemed,setRedeemed]=useState<Record<string,string>>({});
  const [busyId,setBusyId]=useState<string|null>(null);

  async function load(cityValue = city, categoryValue = category){
    setLoading(true);
    const params = new URLSearchParams();
    if(cityValue.trim()) params.set("city", cityValue.trim());
    if(categoryValue.trim()) params.set("category", categoryValue.trim());
    const res = await fetch("/api/benefits?"+params.toString(), {cache:"no-store"});
    const data = await res.json().catch(()=>null);
    setItems(data?.benefits || []);
    setLoading(false);
  }
  useEffect(()=>{ void load(); },[]);

  async function redeem(id:string){
    const ok = await confirmAction({ title: "Registrar resgate", description: "Vamos registrar este resgate para você. Mostre o código ao parceiro para validar a condição do benefício.", confirmLabel: "Registrar resgate" });
    if(!ok) return;
    setBusyId(id);
    const res = await fetch("/api/benefits/"+id+"/redeem", {method:"POST"});
    const data = await res.json().catch(()=>null);
    setBusyId(null);
    if(!res.ok){ notify.error(data?.error || "Não foi possível registrar o resgate."); return; }
    setRedeemed(prev=>({...prev,[id]:data?.redemption?.code || "confirmado"}));
    notify.success("Resgate registrado. Mostre o código ao parceiro.");
    void load();
  }

  return <div className="space-y-4">
    <section className="rounded-2xl border border-[#533827]/10 bg-white p-5 shadow-sm">
      <h2 className="font-heading text-2xl font-bold text-brand-brown">Benefícios do Clube</h2>
      <p className="mt-2 text-sm text-[#533827]/80">Parceiros e benefícios reais cadastrados pelo Clube Nó Pet. Condições, elegibilidade e disponibilidade podem variar.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <label className="grid gap-1 text-sm font-semibold">Cidade<input className="min-h-11 rounded-xl border border-[#533827]/20 bg-[#FAF7F2]/60 px-3" value={city} onChange={e=>setCity(e.target.value)} placeholder="Ex.: São Paulo"/></label>
        <label className="grid gap-1 text-sm font-semibold">Categoria<input className="min-h-11 rounded-xl border border-[#533827]/20 bg-[#FAF7F2]/60 px-3" value={category} onChange={e=>setCategory(e.target.value)} placeholder="Pet shop, clínica..."/></label>
        <div className="flex items-end"><button type="button" className="club-button club-button-primary" onClick={()=>void load()}>Filtrar</button></div>
      </div>
    </section>

    {loading ? (
      <div className="space-y-3" role="status" aria-busy="true" aria-label="Carregando benefícios">
        <div className="h-36 animate-pulse rounded-2xl border border-[#533827]/10 bg-white" />
        <div className="h-36 animate-pulse rounded-2xl border border-[#533827]/10 bg-white" />
        <span className="sr-only">Carregando benefícios…</span>
      </div>
    ) : items.length===0 ? (
      <section className="rounded-2xl border border-dashed border-[#533827]/25 bg-white p-6 text-center text-sm text-[#533827]/75">
        <p className="font-heading font-bold text-[#533827]">Nenhum benefício por aqui ainda</p>
        <p className="mt-1">Nenhum benefício ativo foi encontrado para os filtros selecionados.</p>
        {(city || category) && (
          <button type="button" className="club-button club-button-secondary mt-3" onClick={()=>{ setCity(""); setCategory(""); void load("",""); }}>Limpar filtros</button>
        )}
      </section>
    ) : (
      <div className="grid gap-4">
        {items.map(b=> {
          const soldOut = b.quantityTotal !== null && b.quantityUsed >= b.quantityTotal;
          return <article key={b.id} className="rounded-2xl border border-[#533827]/10 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-[#934620]">{b.partner.category || "Parceiro"}{b.city||b.partner.city ? " ? "+(b.city||b.partner.city) : ""}</p>
                <h3 className="mt-1 font-heading text-xl font-bold text-brand-brown">{b.title}</h3>
                <p className="text-sm font-semibold text-[#533827]/80">{b.partner.name}</p>
              </div>
              <div className="text-right text-xs text-[#533827]/65">
                {b.endsAt ? <p>Válido até {new Date(b.endsAt).toLocaleDateString("pt-BR")}</p> : <p>Consulte validade</p>}
                <p>Limite: {b.limitPerUser} por usuário</p>
              </div>
            </div>
            {b.description && <p className="mt-3 text-sm text-[#533827]/80">{b.description}</p>}
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              {b.discountPercent ? <span className="rounded-full bg-[#F8ECE3] px-2 py-1 font-semibold text-[#934620]">{b.discountPercent}%</span> : null}
              {b.discountValueCents ? <span className="rounded-full bg-[#F8ECE3] px-2 py-1 font-semibold text-[#934620]">R$ {(b.discountValueCents/100).toFixed(2).replace(".",",")}</span> : null}
              {b.promoCode ? <span className="rounded-full border border-[#533827]/15 px-2 py-1 font-semibold">Cupom: {b.promoCode}</span> : null}
              <span className="rounded-full border border-[#533827]/15 px-2 py-1">Elegibilidade: {b.eligiblePlans || "all"}</span>
              {soldOut ? <span className="rounded-full bg-red-50 px-2 py-1 font-semibold text-red-700">Esgotado</span> : null}
            </div>
            {b.rules && <p className="mt-3 text-xs text-[#533827]/70"><strong>Regras:</strong> {b.rules}</p>}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button type="button" className="club-button club-button-primary" disabled={soldOut || busyId===b.id} onClick={()=>void redeem(b.id)}>{busyId===b.id?"Registrando...":soldOut?"Indisponível":"Registrar resgate"}</button>
              {redeemed[b.id] && <span className="rounded-xl bg-[#F3F5EE] px-3 py-2 text-sm font-semibold text-[#3F4A32]">Código: {redeemed[b.id]}</span>}
              {b.partner.website && <a className="text-sm font-semibold underline" href={b.partner.website} target="_blank" rel="noreferrer">Site do parceiro</a>}
              {b.partner.whatsapp && <a className="text-sm font-semibold underline" href={"https://wa.me/"+b.partner.whatsapp.replace(/\D/g,"")} target="_blank" rel="noreferrer">WhatsApp</a>}
            </div>
            <p className="mt-3 text-[11px] text-[#533827]/60">O resgate é registrado para controle. A validação final da oferta é feita pelo parceiro conforme as regras informadas.</p>
          </article>;
        })}
      </div>
    )}
  </div>;
}
