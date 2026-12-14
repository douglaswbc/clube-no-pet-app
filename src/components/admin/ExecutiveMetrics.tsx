"use client";
import { useState } from "react";
import { formatBRL } from "@/lib/money";
import { input, panel } from "./shared";
import { useAdminQuery, QueryStatus } from "./useAdminQuery";
interface Metrics {
  from: string;
  to: string;
  days: { date: string; users: number; pets: number }[];
  expired: number;
  revenue: { monthlyCents: number; annualizedCents: number; included: number; unknown: number };
}
export default function ExecutiveMetrics() {
  const [period, setPeriod] = useState("30");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const query = useAdminQuery<Metrics>("/api/admin/metrics?" + new URLSearchParams({ period, from, to }));
  const data = query.data;
  return (
    <section className={`${panel} space-y-4`} aria-label="Crescimento e receita recorrente">
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm font-semibold">
          Período de cadastros
          <select className={input} value={period} onChange={(e) => setPeriod(e.target.value)}>
            <option value="today">Hoje</option>
            <option value="7">Últimos 7 dias</option>
            <option value="30">Últimos 30 dias</option>
            <option value="90">Últimos 90 dias</option>
            <option value="month">Mês atual</option>
            <option value="custom">Personalizado</option>
          </select>
        </label>
        {period === "custom" && (
          <>
            <label className="grid gap-1 text-sm">
              Desde
              <input type="date" className={input} value={from} onChange={(e) => setFrom(e.target.value)} />
            </label>
            <label className="grid gap-1 text-sm">
              Até
              <input type="date" className={input} value={to} onChange={(e) => setTo(e.target.value)} />
            </label>
          </>
        )}
      </div>
      <QueryStatus {...query} />
      {data && (
        <>
          <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div>
              <dt className="text-sm">Novos usuários no período</dt>
              <dd className="text-2xl font-bold">{data.days.reduce((sum, day) => sum + day.users, 0)}</dd>
            </div>
            <div>
              <dt className="text-sm">Novos pets no período</dt>
              <dd className="text-2xl font-bold">{data.days.reduce((sum, day) => sum + day.pets, 0)}</dd>
            </div>
            <div>
              <dt className="text-sm">MRR conhecido atual</dt>
              <dd className="text-2xl font-bold">{formatBRL(data.revenue.monthlyCents)}</dd>
            </div>
            <div>
              <dt className="text-sm">ARR conhecido atual</dt>
              <dd className="text-2xl font-bold">{formatBRL(data.revenue.annualizedCents)}</dd>
            </div>
          </dl>
          <p className="text-xs">
            Receita recorrente normalizada das {data.revenue.included} assinaturas ativas com preço e periodicidade
            registrados. {data.revenue.unknown} sem condições suficientes para cálculo. ARR = MRR × 12. Esses
            indicadores atuais não representam valores recebidos no período nem receita líquida.
          </p>
          <p className="text-sm">{data.expired} assinaturas com vigência encerrada atualmente.</p>
          <details>
            <summary className="cursor-pointer font-semibold">Cadastros por dia</summary>
            <div className="mt-3 max-h-80 overflow-y-auto">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Usuários e pets cadastrados por dia no fuso de São Paulo</caption>
                <thead>
                  <tr>
                    <th scope="col">Data</th>
                    <th scope="col">Usuários</th>
                    <th scope="col">Pets</th>
                  </tr>
                </thead>
                <tbody>
                  {data.days.map((day) => (
                    <tr key={day.date} className="border-t border-[#533827]/10">
                      <th scope="row" className="py-2 font-normal">
                        {day.date.split("-").reverse().join("/")}
                      </th>
                      <td>{day.users}</td>
                      <td>{day.pets}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  );
}
