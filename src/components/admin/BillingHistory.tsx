"use client";
import { useState } from "react";
import type { AdminPagination } from "@/lib/admin-pagination";
import { formatTime, Pagination, type BillingSubscription } from "./shared";
import { formatBRL } from "@/lib/money";
import { useAdminQuery, QueryStatus } from "./useAdminQuery";
interface Detail extends AdminPagination {
  subscription:BillingSubscription & {planSnapshotName:string;planSnapshotInterval:string;planSnapshotPriceCents:number};
  membership:{label:string;allowed:boolean}|null;
  events:{id:string;type:string;eventAt:string;receivedAt:string}[];
}
export default function BillingHistory({id}:{id:string}) {
  const [page,setPage]=useState(1);const query=useAdminQuery<Detail>(`/api/admin/billing/${encodeURIComponent(id)}?page=${page}`);const data=query.data;
  return <div className="mt-3 space-y-3 text-sm"><QueryStatus {...query}/>{data&&<>
    <dl className="grid gap-2 sm:grid-cols-2"><div><dt className="font-semibold">Plano contratado</dt><dd>{data.subscription.planSnapshotName||"Contrato anterior ao catálogo"}</dd></div>
      <div><dt className="font-semibold">Preço registrado</dt><dd>{data.subscription.planSnapshotPriceCents>0?`${formatBRL(data.subscription.planSnapshotPriceCents)} / ${data.subscription.planSnapshotInterval === "year"?"ano":"mês"}`:"Sem valor confiável registrado"}</dd></div>
      <div><dt className="font-semibold">Status comercial</dt><dd>{data.subscription.status}</dd></div><div><dt className="font-semibold">Status do provedor</dt><dd>{data.subscription.providerStatus}</dd></div>
      <div><dt className="font-semibold">Pagamento</dt><dd>{data.subscription.paymentStatus||"Sem informação"}</dd></div><div><dt className="font-semibold">Acesso da conta</dt><dd>{data.membership?.label||"Sem conta vinculada"}</dd></div></dl>
    <p>Para conciliar, compare o CSV do Clube com o relatório do provedor. Reenvie eventos elegíveis pelo histórico de webhooks do Mercado Pago. A concessão manual de acesso fica em Usuários.</p>
    <ul className="space-y-2">{data.events.map(event=><li key={event.id}><strong>{event.type}</strong><p>Ocorrido em {formatTime.format(new Date(event.eventAt))} · recebido em {formatTime.format(new Date(event.receivedAt))}</p></li>)}</ul>
    {data.events.length===0&&<p>Nenhum evento vinculado ao histórico deste contrato.</p>}
    <Pagination pagination={data} label="Paginação de eventos" itemCountLabel={`${data.total} eventos`} disabled={query.loading} onPageChange={setPage}/>
  </>}</div>;
}
