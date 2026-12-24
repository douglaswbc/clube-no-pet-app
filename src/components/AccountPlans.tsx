"use client";

import { useEffect, useState } from "react";
import PlanComparison from "@/components/PlanComparison";
import { confirmAction } from "@/components/ConfirmDialog";
import { notify } from "@/lib/toast";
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
  subscription: {
    planId: string | null;
    provider: string;
    status: string;
    paidUntil: string | null;
    planSnapshotName: string;
    planSnapshotInterval: string;
    planSnapshotPriceCents: number;
    pendingPlanId: string | null;
    pendingPlanInterval: string;
    pendingPlanPriceCents: number;
    pendingEffectiveAt: string | null;
  } | null;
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
const panel = "space-y-3 rounded-2xl border border-[#533827]/10 bg-white p-4 shadow-card sm:p-5";

export default function AccountPlans() {
  const [details, setDetails] = useState<AccountPlan | null>(null);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoadError("");
    fetch("/api/account/plan", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || "Não foi possível carregar seu plano.");
        if (!controller.signal.aborted) setDetails(data);
      })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setLoadError(failure instanceof Error ? failure.message : "Não foi possível carregar seu plano.");
        }
      });
    return () => controller.abort();
  }, [reloadKey]);

  async function changePlan(targetPlan: PlanView): Promise<boolean> {
    if (!details?.subscription) return false;
    const interval = details.subscription.planSnapshotInterval === "year" ? "year" : "month";
    const price = targetPlan.prices.find((item) => item.interval === interval);
    const effective = details.subscription.pendingEffectiveAt ?? details.expiresAt;
    const effectiveLabel = effective ? localDate.format(new Date(effective)) : "na próxima renovação";
    const toFree = targetPlan.isDefault;
    const confirmed = await confirmAction({
      title: toFree ? `Migrar para o ${targetPlan.name}?` : `Mudar para ${targetPlan.name}?`,
      description: toFree
        ? `As cobranças futuras serão canceladas. Você mantém o plano atual até ${effectiveLabel} e depois volta ao Essencial, sem perder pets, históricos ou anexos.`
        : `A partir de ${effectiveLabel}, sua assinatura passa para ${targetPlan.name}${price ? ` por ${formatBRL(price.amountCents)} (${interval === "month" ? "mensal" : "anual"})` : ""}, mantendo a periodicidade atual. Até lá, nada muda e não há cobrança proporcional.`,
      confirmLabel: toFree ? "Migrar para o Essencial" : "Confirmar mudança",
      tone: toFree ? "danger" : "default",
    });
    if (!confirmed) return false;
    try {
      const response = await fetch("/api/account/plan-change", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetPlanId: targetPlan.id }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível concluir a mudança de plano.");
      notify.success(
        toFree
          ? `Mudança agendada para o Essencial a partir de ${effectiveLabel}.`
          : `Mudança para ${targetPlan.name} agendada para ${effectiveLabel}.`,
      );
      setReloadKey((key) => key + 1);
      return true;
    } catch (failure) {
      notify.error(failure instanceof Error ? failure.message : "Não foi possível concluir a mudança de plano.");
      return false;
    }
  }

  if (!details) {
    return loadError ? (
      <section className={panel} aria-labelledby="account-plan-heading">
        <h3 id="account-plan-heading" className="font-heading text-lg font-bold">Plano e cobrança</h3>
        <p role="alert" className="text-sm text-[#934620]">{loadError}</p>
        <button type="button" className="club-button club-button-secondary" onClick={() => setReloadKey((key) => key + 1)}>
          Tentar novamente
        </button>
      </section>
    ) : (
      <p role="status">Carregando seu plano…</p>
    );
  }

  const pendingPlan = details.subscription?.pendingPlanId
    ? details.plans.find((plan) => plan.id === details.subscription?.pendingPlanId) ?? null
    : null;
  const hasActivePlanChange = details.source === "subscription" && Boolean(details.subscription);
  const planChange = hasActivePlanChange && details.subscription
    ? {
        currentPlanId: details.subscription.planId ?? details.plan.id,
        interval: (details.subscription.planSnapshotInterval === "year" ? "year" : "month") as "month" | "year",
        pendingPlanId: details.subscription.pendingPlanId,
      }
    : null;

  return (
    <section className={panel} aria-labelledby="account-plan-heading">
      <h3 id="account-plan-heading" className="font-heading text-lg font-bold">Plano e cobrança</h3>
      <div>
        <p className="font-semibold">{details.subscription?.planSnapshotName && details.source === "subscription" ? details.subscription.planSnapshotName : details.plan.name}</p>
        <p className="text-sm">{details.sourceLabel}</p>
        {details.subscription?.planSnapshotPriceCents ? (
          <p className="text-sm">
            {formatBRL(details.subscription.planSnapshotPriceCents)} por {details.subscription.planSnapshotInterval === "year" ? "ano" : "mês"}
          </p>
        ) : null}
        {details.plan.isDefault && !details.legacyMember && (
          <p className="mt-1 text-sm text-[#533827]/80">Você está no plano gratuito. Assine um plano pago abaixo para ampliar recursos sem perder o que já usa — o código de indicação é opcional.</p>
        )}
        <p className="mt-1 text-sm">
          {details.legacyMember
            ? `${details.petCount} pet(s) cadastrados com acesso legado.`
            : `Pets cadastrados: ${details.petCount} de ${details.petLimit}.`}
        </p>
        {details.expiresAt && <p className="text-sm">Acesso vigente até {localDate.format(new Date(details.expiresAt))}.</p>}
        {pendingPlan && details.expiresAt && (
          <p className="mt-2 rounded-xl border border-[#C86432]/40 bg-[#F8ECE3] p-3 text-sm font-semibold" role="status">
            Mudança agendada: você permanece no plano atual até {localDate.format(new Date(details.expiresAt))} e passa para {pendingPlan.name}
            {details.subscription?.pendingEffectiveAt ? ` a partir de ${localDate.format(new Date(details.subscription.pendingEffectiveAt))}` : ""}, na mesma periodicidade.
          </p>
        )}
        {details.subscription && (
          <a
            href="https://www.mercadopago.com.br/subscriptions"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-block text-sm font-semibold text-[#934620] underline"
          >
            Gerenciar ou cancelar assinatura no Mercado Pago
          </a>
        )}
        {details.offerDifference && (
          <p className="text-sm">
            A oferta registrada foi de {formatBRL(details.offerDifference.recorded)}.
            O catálogo atual mostra {formatBRL(details.offerDifference.current)} para o mesmo período.
          </p>
        )}
      </div>

      {details.history.length > 0 && (
        <details>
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

      <div id="comparar-planos" className="scroll-mt-24">
        <h4 className="mb-3 font-heading font-bold">Escolher ou trocar de plano</h4>
        <p className="mb-3 text-sm text-[#533827]/80">
          {hasActivePlanChange
            ? "Trocas entre planos pagos valem na próxima renovação, mantendo mensal/anual. Para voltar ao Essencial, as cobranças futuras são canceladas e o acesso pago continua até o fim do período já pago."
            : "Assine sem precisar informar um código de indicação. Se tiver um, ele é opcional."}
        </p>
        <PlanComparison
          plans={details.plans}
          currentPlan={details.plan.slug}
          allowCheckout={details.source !== "subscription"}
          planChange={planChange}
          onPlanChange={hasActivePlanChange ? changePlan : undefined}
        />
      </div>
    </section>
  );
}
