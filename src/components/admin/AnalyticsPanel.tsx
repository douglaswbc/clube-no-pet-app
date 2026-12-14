"use client";
import { panel } from "./shared";
import ExecutiveMetrics from "./ExecutiveMetrics";
import { useAdminAccess } from "./AdminAccess";

const unavailable = [
  "Funil de cadastro e ativação (instrumentação first-party ainda não registrada)",
  "Conversão por plano com janela definida por evento",
  "Retenção por coorte",
  "Origem de aquisição e campanhas UTM",
  "Conversão por parceiro/afiliado",
  "Utilização de funcionalidades por evento",
  "CAC e LTV (exigem dados confiáveis de aquisição/custos/margem)",
];

export default function AnalyticsPanel() {
  const can = useAdminAccess();
  return (
    <div className="space-y-4">
      {can("metrics.read") && <ExecutiveMetrics />}
      <section className={panel + " space-y-3"}>
        <h2 className="font-heading text-xl font-bold">Analytics first-party</h2>
        <p className="text-sm text-[#533827]/85">
          Esta versão não registra eventos analíticos fictícios nem calcula CAC/LTV sem base confiável.
          Os indicadores abaixo ficam como <strong>dados insuficientes</strong> até a instrumentação e o
          armazenamento de eventos first-party serem implantados.
        </p>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {unavailable.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm">
          <p className="font-semibold">Definições reservadas (quando houver dados)</p>
          <p className="mt-1">MRR: soma das receitas recorrentes normalizadas mensalmente de assinaturas ativas. ARR: MRR × 12. ARPU: MRR conhecido dividido por pagantes identificáveis, apenas quando não houver condições desconhecidas. Churn/conversão/CAC/LTV: somente com eventos e custos reconciliados.</p>
        </div>
      </section>
    </div>
  );
}
