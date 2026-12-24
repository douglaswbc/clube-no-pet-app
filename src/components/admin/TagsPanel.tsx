"use client";
import { useState } from "react";
import { useAdminAccess } from "./AdminAccess";
import { panel, input, formatDate, Pagination } from "./shared";
import { QueryStatus, useAdminQuery } from "./useAdminQuery";
import AdminDataTable from "./AdminDataTable";
import AdminActionDialog from "./AdminActionDialog";
import { notify } from "@/lib/toast";
import { useBrowserOrigin } from "@/lib/use-browser-origin";
import { canTransitionTagStatus, tagStatusLabels, tagStatuses, type TagStatus } from "@/lib/tag-status";

type TagRow = { id:string; publicToken:string; status:string; kind:string; partnerName:string; createdAt:string; batch?:{name:string}|null; pet?:{id:string;name:string}|null; owner?:{email:string;nome:string}|null };
type Page = { page:number; total:number; totalPages:number; pageSize:number; tags:TagRow[] };
type PartnerOption = { id:string; name:string };

const irreversible: TagStatus[] = ["blocked", "replaced", "revoked"];

export default function TagsPanel(){
  const can = useAdminAccess();
  const [q,setQ]=useState(""); const [status,setStatus]=useState(""); const [page,setPage]=useState(1);
  const [batchName,setBatchName]=useState(""); const [batchKind,setBatchKind]=useState("qr_nfc"); const [qty,setQty]=useState(10); const [partner,setPartner]=useState(""); const [partnerId,setPartnerId]=useState(""); const [notes,setNotes]=useState("");
  const [created,setCreated]=useState<Array<{id:string;publicToken:string;activationCode:string}>|null>(null);
  const [statusDialog,setStatusDialog]=useState<{tag:TagRow; next:TagStatus}|null>(null);
  const [dialogReason,setDialogReason]=useState("");
  const [dialogOwnerEmail,setDialogOwnerEmail]=useState("");
  const [dialogPetId,setDialogPetId]=useState("");
  const [dialogBusy,setDialogBusy]=useState(false);
  const query = useAdminQuery<Page>("/api/admin/tags?"+new URLSearchParams({q,status,page:String(page)}));
  const partners = useAdminQuery<{items:PartnerOption[]}>("/api/admin/partners");
  const tags = query.data?.tags ?? [];
  const base = useBrowserOrigin();

  async function createBatch(e:React.FormEvent){
    e.preventDefault();
    const res = await fetch("/api/admin/tags",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:batchName,kind:batchKind,quantity:qty,partnerName:partner,partnerId: partnerId || undefined,notes})});
    const data = await res.json().catch(()=>null);
    if(!res.ok){ notify.error(data?.error || "Não foi possível criar o lote."); return; }
    setCreated(data.items); setBatchName(""); setNotes(""); setPartner(""); setPartnerId(""); notify.success("Lote criado."); void query.refresh();
  }

  function openStatusDialog(tag: TagRow, next: TagStatus) {
    setStatusDialog({ tag, next });
    setDialogReason("");
    setDialogOwnerEmail(tag.owner?.email || "");
    setDialogPetId(tag.pet?.id || "");
  }

  async function confirmStatusChange() {
    if (!statusDialog) return;
    if (dialogReason.trim().length < 3) { notify.error("Informe o motivo da alteração."); return; }
    setDialogBusy(true);
    try {
      const res = await fetch("/api/admin/tags/"+statusDialog.tag.id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({status:statusDialog.next, reason:dialogReason.trim(), ownerEmail: dialogOwnerEmail || undefined, petId: dialogPetId || undefined})});
      const data = await res.json().catch(()=>null);
      if(!res.ok){ notify.error(data?.error || "Não foi possível atualizar a tag."); return; }
      notify.success("Status atualizado."); setStatusDialog(null); void query.refresh();
    } finally { setDialogBusy(false); }
  }

  function copy(text:string, label:string){ navigator.clipboard?.writeText(text).then(()=>notify.success(label+" copiado.")).catch(()=>notify.error("Não foi possível copiar.")); }

  function downloadCreatedCsv() {
    if (!created) return;
    const rows = created.map(item => [item.id, item.publicToken, `${base}/tag/${item.publicToken}`, item.activationCode].map(v=>`"${String(v).replaceAll('"','""')}"`).join(";"));
    const blob = new Blob([["ID;Token público;URL;Código de ativação", ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = "codigos-de-ativacao.csv"; anchor.click();
    URL.revokeObjectURL(url);
  }

  const validNextStatuses = (tag: TagRow) => tagStatuses.filter((next) => next !== tag.status && canTransitionTagStatus(tag.status as TagStatus, next));

  return <div className="space-y-4">
    <QueryStatus {...query}/>
    {can("tags.write") && <section className={panel + " space-y-3"}>
      <h2 className="font-heading text-xl font-bold">Gerar lote de tags</h2>
      <p className="text-sm text-[#533827]/80">Os códigos de ativação são exibidos uma única vez após a geração. Baixe o CSV para produção e guarde os códigos com segurança. O token público vai na URL/QR/NFC; o código de ativação comprova posse.</p>
      <form onSubmit={createBatch} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <label className="grid gap-1 text-sm font-semibold">Nome do lote<input className={input} value={batchName} onChange={e=>setBatchName(e.target.value)} required maxLength={120}/></label>
        <label className="grid gap-1 text-sm font-semibold">Tipo<select className={input} value={batchKind} onChange={e=>setBatchKind(e.target.value)}><option value="qr_nfc">NFC + QR Code</option><option value="qr">QR Code</option><option value="nfc">NFC</option><option value="collar_tag">Coleira com tag</option><option value="other">Outro</option></select></label>
        <label className="grid gap-1 text-sm font-semibold">Quantidade<input className={input} type="number" min={1} max={200} value={qty} onChange={e=>setQty(Number(e.target.value))}/></label>
        <label className="grid gap-1 text-sm font-semibold">Parceiro/distribuidor<select className={input} value={partnerId} onChange={e=>{ const id=e.target.value; setPartnerId(id); setPartner((partners.data?.items ?? []).find(p=>p.id===id)?.name || ""); }}><option value="">Sem parceiro cadastrado</option>{(partners.data?.items ?? []).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Observações<input className={input} value={notes} onChange={e=>setNotes(e.target.value)} maxLength={500}/></label>
        <div className="flex items-end"><button className="club-button club-button-primary" type="submit">Gerar lote</button></div>
      </form>
      {created && <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm" role="status">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-semibold">Códigos de ativação (mostrados uma vez)</p>
          <button type="button" className="club-button club-button-secondary" onClick={downloadCreatedCsv}>Baixar CSV</button>
        </div>
        <p className="mt-1 text-[#533827]/80">Copie/baixe agora. O sistema guarda apenas o hash.</p>
        <div className="mt-2 max-h-56 overflow-auto">
          <table className="w-full text-left text-xs"><caption className="sr-only">Tags recém-geradas com códigos de ativação</caption><thead><tr><th scope="col">ID</th><th scope="col">Token público</th><th scope="col">URL</th><th scope="col">Código de ativação</th></tr></thead><tbody>
            {created.map(item=>{ const url=base+"/tag/"+item.publicToken; return <tr key={item.id} className="border-t border-amber-200"><td className="py-1 pr-2">{item.id}</td><td className="py-1 pr-2 font-mono">{item.publicToken}</td><td className="py-1 pr-2"><button type="button" className="underline" onClick={()=>copy(url,"URL")}>Copiar URL</button></td><td className="py-1 pr-2 font-mono font-bold">{item.activationCode}</td></tr>; })}
          </tbody></table>
        </div>
      </div>}
    </section>}

    <section className={panel + " space-y-3"}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-bold">Tags</h2>
          <p className="text-sm text-[#533827]/75">Consulta operacional. Tokens públicos podem ser exportados; códigos de ativação não são recuperáveis.</p>
        </div>
        <div className="flex flex-wrap gap-2"><a className="club-button club-button-secondary" href="/api/admin/tags/export">Exportar CSV</a><a className="club-button club-button-secondary" href="/admin/tags/imprimir">Imprimir QR Codes</a></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <label className="grid gap-1 text-sm font-semibold">Busca<input className={input} value={q} onChange={e=>{setQ(e.target.value); setPage(1);}} placeholder="ID, token, lote, parceiro"/></label>
        <label className="grid gap-1 text-sm font-semibold">Status<select className={input} value={status} onChange={e=>{setStatus(e.target.value); setPage(1);}}><option value="">Todos</option>{Object.entries(tagStatusLabels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
      </div>
      <AdminDataTable
        caption="Tags, status e vínculos"
        rows={tags}
        rowKey={(tag)=>tag.id}
        loading={query.loading}
        error={rowsError(query)}
        onRetry={()=>void query.refresh()}
        emptyMessage="Nenhuma tag encontrada. Ajuste a busca ou gere um novo lote."
        columns={[
          { key:"tag", label:"Tag", render:(tag)=><div><div className="font-semibold">{tag.id.slice(-8).toUpperCase()}</div><div className="font-mono text-[11px] text-[#533827]/65">{tag.publicToken.slice(0,12)}…</div><button type="button" className="mt-1 text-xs underline" onClick={()=>copy(base+"/tag/"+tag.publicToken,"URL da tag")}>Copiar URL/QR</button></div> },
          { key:"status", label:"Status", render:(tag)=><span className="rounded-full bg-[#F8ECE3] px-2 py-0.5 text-xs font-semibold text-[#934620]">{tagStatusLabels[tag.status as TagStatus] || tag.status}</span> },
          { key:"lote", label:"Lote/Tipo", render:(tag)=><div>{tag.batch?.name || "?" }<div className="text-xs text-[#533827]/65">{tag.kind}{tag.partnerName ? " · " + tag.partnerName : ""}</div></div> },
          { key:"vinculo", label:"Vínculo", render:(tag)=><div>{tag.pet?.name || "Sem pet"}<div className="text-xs text-[#533827]/65">{tag.owner?.email || "Sem titular"}</div></div> },
          { key:"criada", label:"Criada", mobile:false, render:(tag)=>formatDate.format(new Date(tag.createdAt)) },
        ]}
        actions={(tag)=>(
          <>
            <a className="rounded-full border border-[#533827]/20 px-2 py-1 text-xs font-semibold hover:bg-[#FAF7F2]" href={"/admin/tags/imprimir?id="+tag.id} target="_blank" rel="noreferrer">QR/Imprimir</a>
            {can("tags.write") && validNextStatuses(tag).map(next=>(
              <button key={next} type="button" className="rounded-full border border-[#533827]/20 px-2 py-1 text-xs font-semibold hover:bg-[#FAF7F2]" onClick={()=>openStatusDialog(tag,next)}>{tagStatusLabels[next]}</button>
            ))}
          </>
        )}
      />
      {query.data && <Pagination pagination={query.data} itemCountLabel={String(query.data.total) + " tag(s)"} label="Paginação de tags" disabled={query.loading} onPageChange={setPage} />}
    </section>

    <AdminActionDialog
      open={Boolean(statusDialog)}
      title={statusDialog ? `Mudar para “${tagStatusLabels[statusDialog.next]}”?` : ""}
      description={statusDialog && irreversible.includes(statusDialog.next)
        ? "Esta é uma ação irreversível ou de encerramento da tag. O estado final não pode ser reativado."
        : statusDialog ? `Tag ${statusDialog.tag.id.slice(-8).toUpperCase()} passará de ${tagStatusLabels[statusDialog.tag.status as TagStatus] || statusDialog.tag.status} para ${tagStatusLabels[statusDialog.next]}.` : undefined}
      confirmLabel="Confirmar alteração"
      danger={Boolean(statusDialog && irreversible.includes(statusDialog.next))}
      busy={dialogBusy}
      onConfirm={()=>void confirmStatusChange()}
      onClose={()=>setStatusDialog(null)}
    >
      <label className="grid gap-1 text-sm font-semibold">Motivo<input className={input} value={dialogReason} onChange={e=>setDialogReason(e.target.value)} required maxLength={300} placeholder="Ex.: entrega ao tutor, troca por defeito…"/></label>
      {statusDialog && (statusDialog.next==="linked" || statusDialog.next==="activated" || statusDialog.next==="sold") && (
        <>
          <label className="grid gap-1 text-sm font-semibold">E-mail do titular<input className={input} type="email" value={dialogOwnerEmail} onChange={e=>setDialogOwnerEmail(e.target.value)} placeholder="titular@exemplo.com"/></label>
          <label className="grid gap-1 text-sm font-semibold">ID do pet<input className={input} value={dialogPetId} onChange={e=>setDialogPetId(e.target.value)} placeholder="cuid…"/></label>
        </>
      )}
    </AdminActionDialog>
  </div>;
}

function rowsError(query: { error: string }) {
  return query.error;
}
