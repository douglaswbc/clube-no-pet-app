"use client";
import type { adminFinance } from "@/lib/admin-finance";
import { formatBRL } from "@/lib/money";
import { panel } from "./shared";
import { QueryStatus, useAdminQuery } from "./useAdminQuery";
import { useAdminAccess } from "./AdminAccess";
export default function FinancePanel() {
  const query = useAdminQuery<Awaited<ReturnType<typeof adminFinance>>>("/api/admin/finance");
  const can = useAdminAccess(); const data = query.data;
  return <section className={`${panel} space-y-4`}><h2 className="font-heading text-xl font-bold">Receita recorrente contratada</h2><QueryStatus {...query}/>
    <p className="text-sm">Valores atuais em BRL, normalizados pelo período contratado. Não representam pagamentos recebidos, saldo disponível ou lucro.</p>
    {data && <><dl className="grid gap-4 sm:grid-cols-3">{[["MRR conhecido",formatBRL(data.revenue.monthlyCents)],["ARR conhecido",formatBRL(data.revenue.annualizedCents)],["ARPU conhecido",data.arpuCents === null ? "Dados insuficientes" : formatBRL(data.arpuCents)]].map(([name,value])=><div key={name}><dt className="text-sm">{name}</dt><dd className="text-2xl font-bold">{value}</dd></div>)}</dl>
      <p className="text-sm">MRR soma o valor mensal equivalente de contratos ativos, autorizados e com vigência futura. ARR = MRR × 12. ARPU divide o MRR pelos {data.payingUsers} titulares distintos desses contratos. {data.revenue.unknown} contratos têm condições insuficientes; {data.unknownOwners} não têm titular identificado.</p>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><caption className="mb-2 text-left font-semibold">Distribuição por plano e provedor</caption><thead><tr><th>Plano contratado</th><th>Provedor</th><th>MRR</th><th>Contratos</th><th>Não calculados</th></tr></thead><tbody>{data.groups.map(row=><tr key={`${row.provider}:${row.plan}`} className="border-t"><th className="py-3 font-normal">{row.plan}</th><td>{row.provider}</td><td>{formatBRL(row.monthlyCents)}</td><td>{row.included}</td><td>{row.unknown}</td></tr>)}</tbody></table></div>
      {!data.groups.length && <p className="text-sm">Nenhum contrato recorrente ativo registrado.</p>}
      <details><summary className="cursor-pointer font-semibold">Estados registrados de cobrança</summary><ul className="mt-2 space-y-2 text-sm">{data.states.map(row=><li key={`${row.status}:${row.paymentStatus}`}>{row.status} · pagamento {row.paymentStatus || "não informado"}: {row.count} contratos</li>)}</ul></details>
      <p className="rounded-xl bg-[#F8ECE3] p-4 text-sm">Recebimentos mensais e anuais, receita avulsa e de produtos, valores pendentes, reembolsos, chargebacks, taxas, comissões e receita líquida: dados financeiros insuficientes. O histórico atual registra estados, sem um livro de transações monetárias conciliadas. Contagens de estados não são valores recebidos ou devolvidos.</p>
      {can("finance.export") && <a className="club-button club-button-secondary" href="/api/admin/finance?format=csv" download>Exportar recorrência em CSV</a>}
    </>}
  </section>;
}
