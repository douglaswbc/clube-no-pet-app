"use client";
import { useEffect, useState } from "react";
import { notify } from "@/lib/toast";
import { confirmAction } from "@/components/ConfirmDialog";
import { useBrowserOrigin } from "@/lib/use-browser-origin";

type PetOption = { id: string; name: string };
type TagRow = { id:string; status:string; kind:string; publicToken:string; petId:string|null; pet?:{id:string;name:string}|null; linkedAt?:string|null; activatedAt?:string|null };

const statusLabels: Record<string,string> = { generated:"Gerada", in_production:"Em produção", available:"Disponível", distributed:"Distribuída", sold:"Vendida", activated:"Ativada", linked:"Vinculada", blocked:"Bloqueada", replaced:"Substituída", revoked:"Revogada" };

export default function TagManager({ pets }: { pets: PetOption[] }) {
  const [tags,setTags]=useState<TagRow[]>([]);
  const [loading,setLoading]=useState(true);
  const [code,setCode]=useState("");
  const [petId,setPetId]=useState(pets[0]?.id || "");
  const [busy,setBusy]=useState(false);
  async function load(){ setLoading(true); const res=await fetch("/api/account/tags",{cache:"no-store"}); const data=await res.json().catch(()=>null); setTags(data?.tags||[]); setLoading(false); }
  useEffect(()=>{ void load(); },[]);
  useEffect(()=>{ if(!petId && pets[0]?.id) setPetId(pets[0].id); },[pets,petId]);

  async function activate(e:React.FormEvent){
    e.preventDefault();
    if(!code.trim() || !petId) return;
    setBusy(true);
    const res = await fetch("/api/account/tags",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code:code.trim(), petId})});
    const data = await res.json().catch(()=>null);
    setBusy(false);
    if(!res.ok){ notify.error(data?.error || "Não foi possível ativar a tag."); return; }
    notify.success("Tag ativada e vinculada ao pet."); setCode(""); void load();
  }
  async function action(id:string, actionName:"unlink"|"block"|"request_replacement", label:string){
    const ok = await confirmAction({ title: label, description: actionName==="block" ? "A tag bloqueada deixa de abrir a identificação do pet. Isso é útil em caso de perda, troca ou suspeita de uso indevido." : actionName==="request_replacement" ? "Vamos registrar sua solicitação de substituição para esta tag. O suporte poderá orientar os próximos passos." : "A tag será desvinculada do pet atual. Você poderá vincul?-la novamente depois.", confirmLabel: label, tone: actionName==="block"?"danger":"default" });
    if(!ok) return;
    setBusy(true);
    const res = await fetch("/api/account/tags/"+id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:actionName})});
    const data = await res.json().catch(()=>null);
    setBusy(false);
    if(!res.ok){ notify.error(data?.error || "Não foi possível concluir a ação."); return; }
    notify.success("Ação concluída."); void load();
  }
  function copy(url:string){ navigator.clipboard?.writeText(url).then(()=>notify.success("Link da tag copiado.")).catch(()=>notify.error("Não foi possível copiar o link.")); }
  const origin = useBrowserOrigin();
  return <section className="space-y-3 rounded-2xl border border-[#533827]/10 bg-white p-4 shadow-card sm:p-5">
    <div>
      <h3 className="font-heading text-lg font-bold text-brand-brown">Tags inteligentes</h3>
      <p className="mt-1 text-sm text-[#533827]/75">Ative uma tag física com o código de ativação e vincule ao seu pet. O QR Code/NFC da tag usa um link público; dados pessoais só aparecem conforme suas configurações.</p>
    </div>
    <form onSubmit={activate} className="grid gap-3 sm:grid-cols-[1fr_220px_auto] sm:items-end">
      <label className="grid gap-1 text-sm font-semibold">Código de ativação
        <input className="min-h-11 w-full rounded-xl border border-[#533827]/20 bg-[#FAF7F2]/60 px-3 text-sm" value={code} onChange={e=>setCode(e.target.value)} placeholder="XXXXX-XXXXX" autoCapitalize="characters" />
      </label>
      <label className="grid gap-1 text-sm font-semibold">Pet
        <select className="min-h-11 w-full rounded-xl border border-[#533827]/20 bg-[#FAF7F2]/60 px-3 text-sm" value={petId} onChange={e=>setPetId(e.target.value)}>
          <option value="">Selecione um pet</option>
          {pets.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      <button type="submit" disabled={busy || !code.trim() || !petId} className="club-button club-button-primary disabled:opacity-60">{busy?"Salvando...":"Ativar e vincular"}</button>
    </form>
    {pets.length===0 && <p className="text-sm text-[#533827]/70">Cadastre um pet antes de vincular uma tag.</p>}
    <div className="space-y-2">
      <p className="text-sm font-semibold">Minhas tags</p>
      {loading ? <p className="text-sm text-[#533827]/70">Carregando tags...</p> : tags.length===0 ? <p className="text-sm text-[#533827]/70">Nenhuma tag vinculada ? sua conta.</p> : (
        <ul className="space-y-2">
          {tags.map(tag => {
            const url = origin + "/tag/" + tag.publicToken;
            return (
            <li key={tag.id} className="rounded-xl border border-[#533827]/10 bg-[#FAF7F2]/40 p-3 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{tag.pet?.name || "Sem pet vinculado"} <span className="font-normal text-[#533827]/65">? {statusLabels[tag.status] || tag.status}</span></p>
                  <p className="text-xs text-[#533827]/65">Tag {tag.id.slice(-8).toUpperCase()} ? {tag.kind}</p>
                  <p className="mt-1 text-xs text-[#533827]/65 break-all">{url}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="rounded-full border border-[#533827]/20 px-3 py-1 text-xs font-semibold" onClick={()=>copy(url)}>Copiar link</button>
                  <a className="rounded-full border border-[#533827]/20 px-3 py-1 text-xs font-semibold" href={url} target="_blank" rel="noreferrer">Abrir</a>
                  {(tag.status==="linked"||tag.status==="activated") && <button type="button" className="rounded-full border border-[#533827]/20 px-3 py-1 text-xs font-semibold" onClick={()=>void action(tag.id,"unlink","Desvincular tag")}>Desvincular</button>}
                  {!["blocked","revoked","replaced"].includes(tag.status) && <button type="button" className="rounded-full border border-[#533827]/20 px-3 py-1 text-xs font-semibold" onClick={()=>void action(tag.id,"request_replacement","Solicitar substituição")}>Solicitar substituição</button>}
                  {!["blocked","revoked","replaced"].includes(tag.status) && <button type="button" className="rounded-full border border-red-200 px-3 py-1 text-xs font-semibold text-red-700" onClick={()=>void action(tag.id,"block","Bloquear tag")}>Bloquear</button>}
                </div>
              </div>
            </li>
          );})}
        </ul>
      )}
    </div>
    <p className="text-xs text-[#533827]/65">Perdeu a tag ou precisa transferir para outra conta? Bloqueie a tag aqui e fale com o suporte para substituição/transferência com comprovação.</p>
  </section>;
}
