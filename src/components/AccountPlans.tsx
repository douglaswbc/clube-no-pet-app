"use client";

import { useEffect, useState } from "react";
import PlanComparison from "@/components/PlanComparison";
import type { PlanView } from "@/lib/plans";
import { formatBRL } from "@/lib/money";

type AccountPlan = {
  plan: PlanView;
  plans: PlanView[];
  source: string;
  sourceLabel: string;
  expiresAt: string | null;
  petCount: number;
  petLimit: number;
  legacyMember: boolean;
  subscription: { provider: string; status: string; planSnapshotName: string } | null;
  history: { type: string; eventAt: string }[];
  offerDifference: { recorded: number; current: number } | null;
};
const localDate = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" });
const eventLabels: Record<string, string> = {
  PURCHASE_APPROVED: "Pagamento aprovado",
  PURCHASE_REFUNDED: "Pagamento reembolsado",
  PURCHASE_CHARGEBACK: "Pagamento contestado",
  PURCHASE_DELAYED: "Cobrança em atraso",
  PURCHASE_EXPIRED: "Prazo da cobrança expirado",
  SUBSCRIPTION_CANCELLATION: "Cancelamento registrado",
};

export default function AccountPlans() {
  const [details, setDetails] = useState<AccountPlan | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/account/plan", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Falha ao carregar plano");
        setDetails(await response.json());
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, []);

  if (!details) return <p role="status">{failed ? "Não foi possível carregar seu plano." : "Carregando seu plano…"}</p>;
  return (
    <section className="rounded-2xl border border-[#533827]/10 bg-[#FAF7F2] p-4 text-[#533827] sm:p-5">
      <h2 className="font-heading text-lg font-bold">Seu plano</h2>
      <p className="mt-2 font-semibold">{details.subscription?.planSnapshotName && details.source === "subscription" ? details.subscription.planSnapshotName : details.plan.name}</p>
      <p className="text-sm">{details.sourceLabel}</p>
      {details.plan.isDefault && !details.legacyMember && (
        <p className="mt-2 text-sm text-[#533827]/80">Você está usando o plano gratuito. Quando quiser ampliar recursos, compare os planos abaixo sem perder o acesso ao que já usa.</p>
      )}
      <p className="mt-2 text-sm">
        {details.legacyMember
          ? `${details.petCount} pet(s) cadastrados com acesso legado.`
          : `Pets cadastrados: ${details.petCount} de ${details.petLimit}.`}
      </p>
      {details.expiresAt && <p className="text-sm">Acesso vigente até {localDate.format(new Date(details.expiresAt))}.</p>}
      {details.subscription && (
        <a
          href="https://www.mercadopago.com.br/subscriptions"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-block text-sm font-semibold text-[#934620] underline"
        >
          Gerenciar ou cancelar assinatura no Mercado Pago
        </a>
      )}
      {details.offerDifference && (
        <p className="mt-2 text-sm">
          A oferta registrada foi de {formatBRL(details.offerDifference.recorded)}.
          O catálogo atual mostra {formatBRL(details.offerDifference.current)} para o mesmo período.
        </p>
      )}
      {details.history.length > 0 && (
        <details className="mt-4">
          <summary className="cursor-pointer font-semibold">Histórico da assinatura</summary>
          <ul className="mt-2 space-y-1 text-sm">
            {details.history.map((event, index) => (
              <li key={`${event.type}-${event.eventAt}-${index}`}>
                {localDate.format(new Date(event.eventAt))} · {eventLabels[event.type] ?? "Atualização da assinatura"}
              </li>
            ))}
          </ul>
        </details>
      )}
      <details className="mt-4">
        <summary className="cursor-pointer font-semibold">Recursos e preços dos planos</summary>
        <div className="mt-3">
          <PlanComparison
            plans={details.plans}
            currentPlan={details.plan.slug}
            allowCheckout={details.source !== "subscription" && details.subscription?.status !== "pending"}
          />
        </div>
      </details>
    </section>
  );
}
