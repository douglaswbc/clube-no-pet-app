"use client";
import { useState } from "react";
import { useAdminAccess } from "./AdminAccess";
import { panel, input, formatDate, Pagination } from "./shared";
import { QueryStatus, useAdminQuery } from "./useAdminQuery";
import { notify } from "@/lib/toast";
import { useBrowserOrigin } from "@/lib/use-browser-origin";

type TagRow = { id:string; publicToken:string; status:string; kind:string; partnerName:string; createdAt:string; batch?:{name:string}|null; pet?:{id:string;name:string}|null; owner?:{email:string;nome:string}|null };
type Page = { page:number; total:number; totalPages:number; pageSize:number; tags:TagRow[] };

const statuses: Record<string,string> = { generated:"Gerada", in_production:"Em produção", available:"Disponível", distributed:"Distribuída", sold:"Vendida", activated:"Ativada", linked:"Vinculada", blocked:"Bloqueada", replaced:"Substituída", revoked:"Revogada" };

export default function TagsPanel(){
  const can = useAdminAccess();
  const [q,setQ]=useState(""); const [status,setStatus]=useState(""); const [page,setPage]=useState(1);
  const [batchName,setBatchName]=useState(""); const [batchKind,setBatchKind]=useState("qr_nfc"); const [qty,setQty]=useState(10); const [partner,setPartner]=useState(""); const [partnerId,setPartnerId]=useState(""); const [notes,setNotes]=useState("");
  const [created,setCreated]=useState<Array<{id:string;publicToken:string;activationCode:string}>|null>(null);
  const [reason,setReason]=useState("Ajuste operacional");
  const [ownerEmail,setOwnerEmail]=useState("");
  const [petId,setPetId]=useState("");
  const query = useAdminQuery<Page>("/api/admin/tags?"+new URLSearchParams({q,status,page:String(page)}));
  const tags = query.data?.tags ?? [];
  async function createBatch(e:React.FormEvent){
    e.preventDefault();
    const res = await fetch("/api/admin/tags",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:batchName,kind:batchKind,quantity:qty,partnerName:partner,partnerId: partnerId || undefined,notes})});
    const data = await res.json().catch(()=>null);
    if(!res.ok){ notify.error(data?.error || "Não foi possível criar o lote."); return; }
    setCreated(data.items); setBatchName(""); setNotes(""); setPartner(""); setPartnerId(""); notify.success("Lote criado."); void query.refresh();
  }
  async function changeStatus(id:string, next:string){
    const res = await fetch("/api/admin/tags/"+id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({status:next, reason, ownerEmail: ownerEmail || undefined, petId: petId || undefined})});
    const data = await res.json().catch(()=>null);
    if(!res.ok){ notify.error(data?.error || "Não foi possível atualizar a tag."); return; }
    notify.success("Status atualizado."); void query.refresh();
  }
  function copy(text:string, label:string){ navigator.clipboard?.writeText(text).then(()=>notify.success(label+" copiado.")).catch(()=>notify.error("Não foi possível copiar.")); }
  const base = useBrowserOrigin();
  return <div className="space-y-4">
    <QueryStatus {...query}/>
    {can("tags.write") && <section className={panel + " space-y-3"}>
      <h2 className="font-heading text-xl font-bold">Gerar lote de tags</h2>
      <p className="text-sm text-[#533827]/80">Os códigos de ativação são exibidos uma única vez após a geração. Exporte o CSV para produção e guarde os códigos com segurança. O token público vai na URL/QR/NFC; o código de ativação comprova posse.</p>
      <form onSubmit={createBatch} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <label className="grid gap-1 text-sm font-semibold">Nome do lote<input className={input} value={batchName} onChange={e=>setBatchName(e.target.value)} required maxLength={120}/></label>
        <label className="grid gap-1 text-sm font-semibold">Tipo<select className={input} value={batchKind} onChange={e=>setBatchKind(e.target.value)}><option value="qr_nfc">NFC + QR Code</option><option value="qr">QR Code</option><option value="nfc">NFC</option><option value="collar_tag">Coleira com tag</option><option value="other">Outro</option></select></label>
        <label className="grid gap-1 text-sm font-semibold">Quantidade<input className={input} type="number" min={1} max={200} value={qty} onChange={e=>setQty(Number(e.target.value))}/></label>
        <label className="grid gap-1 text-sm font-semibold">Parceiro/distribuidor (nome)<input className={input} value={partner} onChange={e=>setPartner(e.target.value)} maxLength={120}/></label>
        <label className="grid gap-1 text-sm font-semibold">ID do parceiro (opcional)<input className={input} value={partnerId} onChange={e=>setPartnerId(e.target.value)} placeholder="ID do parceiro cadastrado"/></label>
        <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Observações<input className={input} value={notes} onChange={e=>setNotes(e.target.value)} maxLength={500}/></label>
        <div className="flex items-end"><button className="club-button club-button-primary" type="submit">Gerar lote</button></div>
      </form>
      {created && <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm">
        <p className="font-semibold">Códigos de ativação (mostrados uma vez)</p>
        <p className="mt-1 text-[#533827]/80">Copie/baixe agora. O sistema guarda apenas o hash.</p>
        <div className="mt-2 max-h-56 overflow-auto">
          <table className="w-full text-left text-xs"><thead><tr><th>ID</th><th>Token público</th><th>URL</th><th>Código de ativação</th></tr></thead><tbody>
            {created.map(item=>{ const url=base+"/tag/"+item.publicToken; return <tr key={item.id} className="border-t border-amber-200"><td className="py-1 pr-2">{item.id}</td><td className="py-1 pr-2 font-mono">{item.publicToken}</td><td className="py-1 pr-2"><button type="button" className="underline" onClick={()=>copy(url,"URL")}>Copiar URL</button></td><td className="py-1 pr-2 font-mono font-bold">{item.activationCode}</td></tr>; })}
          </tbody></table>
        </div>
      </div>}
    </section>}

    <section className={panel + " space-y-3"}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-bold">Tags</h2>
          <p className="text-sm text-[#533827]/75">Consulta operacional. Tokens públicos podem ser exportados; códigos de ativação não são recuperáveis. Para vinculação/transferência administrativa, informe e-mail do titular e ID do pet antes da ação.</p>
        </div>
        <div className="flex flex-wrap gap-2"><a className="club-button club-button-secondary" href="/api/admin/tags/export">Exportar CSV</a><a className="club-button club-button-secondary" href="/admin/tags/imprimir">Imprimir QR Codes</a></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <label className="grid gap-1 text-sm font-semibold">Busca<input className={input} value={q} onChange={e=>{setQ(e.target.value); setPage(1);}} placeholder="ID, token, lote, parceiro"/></label>
        <label className="grid gap-1 text-sm font-semibold">Status<select className={input} value={status} onChange={e=>{setStatus(e.target.value); setPage(1);}}><option value="">Todos</option>{Object.entries(statuses).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
        <label className="grid gap-1 text-sm font-semibold">Motivo para ações<input className={input} value={reason} onChange={e=>setReason(e.target.value)} maxLength={300}/></label>
        <label className="grid gap-1 text-sm font-semibold">E-mail do titular (opcional)<input className={input} value={ownerEmail} onChange={e=>setOwnerEmail(e.target.value)} placeholder="titular@exemplo.com"/></label>
        <label className="grid gap-1 text-sm font-semibold">ID do pet (opcional)<input className={input} value={petId} onChange={e=>setPetId(e.target.value)} placeholder="cuid..."/></label>
      </div>
      <div className="overflow-auto">
        <table className="w-full min-w-[1000px] text-left text-sm">
          <thead><tr className="border-b border-[#533827]/10 text-xs uppercase tracking-wide text-[#533827]/65"><th className="py-2 pr-2">Tag</th><th className="py-2 pr-2">Status</th><th className="py-2 pr-2">Lote/Tipo</th><th className="py-2 pr-2">Vínculo</th><th className="py-2 pr-2">Criada</th><th className="py-2">Ações</th></tr></thead>
          <tbody>
            {tags.map(tag => { const url=base+"/tag/"+tag.publicToken; return <tr key={tag.id} className="border-b border-[#533827]/8 align-top">
              <td className="py-2 pr-2"><div className="font-semibold">{tag.id.slice(-8).toUpperCase()}</div><div className="font-mono text-[11px] text-[#533827]/65">{tag.publicToken.slice(0,12)}?</div><button type="button" className="mt-1 text-xs underline" onClick={()=>copy(url,"URL da tag")}>Copiar URL/QR</button></td>
              <td className="py-2 pr-2">{statuses[tag.status] || tag.status}</td>
              <td className="py-2 pr-2"><div>{tag.batch?.name || "?"}</div><div className="text-xs text-[#533827]/65">{tag.kind}{tag.partnerName ? " ? " + tag.partnerName : ""}{(tag.batch as any)?.partner?.name ? " ? " + (tag.batch as any).partner.name : ""}</div></td>
              <td className="py-2 pr-2"><div>{tag.pet?.name || "Sem pet"}</div><div className="text-xs text-[#533827]/65">{tag.owner?.email || "Sem titular"}</div></td>
              <td className="py-2 pr-2">{formatDate.format(new Date(tag.createdAt))}</td>
              <td className="py-2"><div className="flex flex-wrap gap-2"><a className="rounded-full border border-[#533827]/20 px-2 py-1 text-xs font-semibold hover:bg-[#FAF7F2]" href={"/admin/tags/imprimir?id="+tag.id} target="_blank" rel="noreferrer">QR/Imprimir</a>{can("tags.write") && ["available","distributed","sold","activated","linked","blocked","replaced","revoked"].map(next => (
                <button key={next} type="button" className="rounded-full border border-[#533827]/20 px-2 py-1 text-xs font-semibold hover:bg-[#FAF7F2]" onClick={()=>void changeStatus(tag.id,next)}>{statuses[next]}</button>
              ))}</div></td>
            </tr>; })}
            {tags.length===0 && <tr><td colSpan={6} className="py-6 text-sm text-[#533827]/70">Nenhuma tag encontrada.</td></tr>}
          </tbody>
        </table>
      </div>
      {query.data && <Pagination pagination={query.data} itemCountLabel={String(query.data.total) + " tag(s)"} label="Paginação de tags" disabled={query.loading} onPageChange={setPage} />}
    </section>
  </div>;
}
