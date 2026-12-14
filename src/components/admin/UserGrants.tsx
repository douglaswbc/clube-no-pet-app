"use client";
import { useState } from "react";
import { confirmAction } from "@/components/ConfirmDialog";
import { notify } from "@/lib/toast";
import { useAdminAccess } from "./AdminAccess";
import { useAdminQuery } from "./useAdminQuery";
import { requestJson, input, formatTime } from "./shared";
interface Grants { plans:{id:string;name:string}[];grants:{id:string;expiresAt:string;revokedAt:string|null;reason:string;plan:{name:string}}[] }
export default function UserGrants({userId,onChanged}:{userId:string;onChanged:()=>Promise<void>}) {
  const url=`/api/admin/users/${encodeURIComponent(userId)}/grants`;
  const query=useAdminQuery<Grants>(url);const can=useAdminAccess();const [busy,setBusy]=useState(false);const [reason,setReason]=useState("");
  async function save(body:Record<string,unknown>) {
    if(reason.trim().length<10){notify.error("Informe uma justificativa com pelo menos 10 caracteres.");return;}
    if(!(await confirmAction({title:"Confirmar alteração do acesso promocional?",description:"Esta ação não registra um pagamento nem altera a assinatura no provedor."})))return;
    setBusy(true);try{await requestJson(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,reason})});await query.refresh();await onChanged();notify.success("Acesso promocional atualizado.");}catch(error){notify.error(error instanceof Error?error.message:"Falha ao atualizar.");}finally{setBusy(false);}
  }
  return <section className="space-y-3 rounded-xl border border-[#533827]/15 p-3"><h3 className="font-heading font-bold">Acessos promocionais</h3>
    {query.error&&<p role="alert" className="text-sm">{query.error}</p>}
    {can("users.write")&&<><label className="grid gap-1 text-sm">Justificativa da concessão ou revogação<input className={input} value={reason} onChange={e=>setReason(e.target.value)} minLength={10} maxLength={300}/></label>
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={event=>{event.preventDefault();const data=new FormData(event.currentTarget);void save({action:"grant",planId:data.get("planId"),expiresAt:new Date(String(data.get("date"))+"T23:59:59-03:00").toISOString()});}}>
        <label className="grid gap-1 text-sm">Plano<select className={input} name="planId" required>{query.data?.plans.map(plan=><option key={plan.id} value={plan.id}>{plan.name}</option>)}</select></label>
        <label className="grid gap-1 text-sm">Validade<input className={input} name="date" type="date" required/></label>
        <button className="club-button club-button-secondary justify-self-start" disabled={busy || !query.data?.plans.length}>Conceder acesso com validade</button>
      </form></>}
    {query.data?.grants.length===0&&<p className="text-sm">Nenhuma concessão registrada.</p>}
    <ul className="space-y-3">{query.data?.grants.map(grant=><li key={grant.id} className="text-sm"><p className="font-semibold">{grant.plan.name} · {grant.revokedAt?"Revogado":new Date(grant.expiresAt)>new Date()?"Vigente":"Expirado"}</p><p>Validade: {formatTime.format(new Date(grant.expiresAt))}</p><p>{grant.reason}</p>{!grant.revokedAt&&can("users.write")&&<button className="mt-1 underline" disabled={busy} onClick={()=>void save({action:"revoke",id:grant.id})}>Revogar concessão</button>}</li>)}</ul>
  </section>;
}
