"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { featureCatalog, type FeatureKey } from "@/lib/features";
import { formatBRL } from "@/lib/money";
import { notify } from "@/lib/toast";
import { planRank } from "@/lib/plan-change";
import type { BillingInterval, PlanView } from "@/lib/plans";
import type { LinkedReferral } from "@/lib/referral-link";

const displayedFeatures: FeatureKey[] = [
  "pet.qrcode", "pet.lost_mode", "pet.vaccination.basic", "pet.weight",
  "pet.reminders", "pet.documents", "notification.push",
];

export interface PlanChangeContext {
  currentPlanId: string;
  interval: BillingInterval;
  pendingPlanId?: string | null;
}

export default function PlanComparison({
  plans, currentPlan, signupUrl, allowCheckout = false, planChange = null, onPlanChange,
}: {
  plans: PlanView[];
  currentPlan?: string;
  signupUrl?: string;
  allowCheckout?: boolean;
  planChange?: PlanChangeContext | null;
  onPlanChange?: (targetPlan: PlanView) => Promise<boolean>;
}) {
  const [referralCode, setReferralCode] = useState("");
  const [linkedReferral, setLinkedReferral] = useState<LinkedReferral | null>(null);
  const [linkBusy, setLinkBusy] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const showReferralField = allowCheckout && !planChange;

  useEffect(() => {
    if (!showReferralField) return;
    const controller = new AbortController();
    fetch("/api/referrals", { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        const data = await response.json().catch(() => null);
        if (!controller.signal.aborted && response.ok && data?.linked) {
          setLinkedReferral(data.linked as LinkedReferral);
          setReferralCode(data.linked.code);
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [showReferralField]);

  async function linkCode() {
    const code = referralCode.trim();
    if (!code || linkBusy) return;
    setLinkBusy(true);
    setError("");
    try {
      const response = await fetch("/api/account/referral-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível vincular o código.");
      setLinkedReferral(data.linked as LinkedReferral);
      setReferralCode(data.linked.code);
      notify.success("Código vinculado à sua conta.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Não foi possível vincular o código.");
    } finally {
      setLinkBusy(false);
    }
  }

  async function startCheckout(planId: string, interval: BillingInterval) {
    const key = `${planId}:${interval}`;
    setBusy(key);
    setError("");
    try {
      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId, interval, referralCode }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.checkoutUrl) throw new Error(data.error || "Não foi possível iniciar o pagamento.");
      window.location.assign(data.checkoutUrl);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Não foi possível iniciar o pagamento.");
      setBusy("");
    }
  }

  async function requestPlanChange(targetPlan: PlanView) {
    if (!onPlanChange) return;
    const key = `${targetPlan.id}:change`;
    setBusy(key);
    setError("");
    try {
      const changed = await onPlanChange(targetPlan);
      if (!changed) setBusy("");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Não foi possível concluir a mudança de plano.");
      setBusy("");
    }
  }

  const currentPlanForRank = planChange ? plans.find((plan) => plan.id === planChange.currentPlanId) ?? null : null;

  return (
    <div>
      {showReferralField && linkedReferral && (
        <div className="mb-4 grid max-w-sm gap-1">
          <span id="plan-referral-code-label" className="text-sm font-semibold">Código de indicação vinculado</span>
          <div className="relative" role="group" aria-labelledby="plan-referral-code-label">
            <input
              aria-labelledby="plan-referral-code-label"
              className="min-h-11 w-full rounded-xl border border-[#8C9A76]/50 bg-[#F3F5EE] px-3 pr-10 text-sm font-semibold"
              value={linkedReferral.code}
              readOnly
              disabled
            />
            <Lock aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4D6840]" />
          </div>
          <p className="text-xs text-[#533827]/70">
            {linkedReferral.kind === "partner"
              ? `Vinculado ao parceiro ${linkedReferral.label}. Sua conta fica atribuída a ele. Este vínculo não pode ser removido.`
              : `Vinculado à indicação de ${linkedReferral.label}. Vocês ganham 30 dias grátis após o pagamento aprovado. Este vínculo não pode ser removido.`}
          </p>
        </div>
      )}
      {showReferralField && !linkedReferral && (
        <div className="mb-4 grid max-w-sm gap-1">
          <label htmlFor="plan-referral-code" className="text-sm font-semibold">
            Tem um código de indicação? (opcional)
          </label>
          <div className="flex gap-2">
            <input
              id="plan-referral-code"
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-[#533827]/20 bg-white px-3 text-sm"
              value={referralCode}
              onChange={(event) => setReferralCode(event.target.value.toUpperCase())}
              maxLength={20}
              placeholder="NP-XXXXXX ou código do parceiro — pode assinar sem preencher"
            />
            <button
              type="button"
              className="club-button club-button-secondary shrink-0"
              disabled={!referralCode.trim() || linkBusy}
              onClick={() => void linkCode()}
            >
              {linkBusy ? "Vinculando…" : "Vincular código"}
            </button>
          </div>
          <p className="text-xs text-[#533827]/70">Ao vincular, o código fica associado à sua conta e não pode ser removido. Com um código de tutor válido, vocês ganham 30 dias grátis após o pagamento aprovado.</p>
        </div>
      )}
      {error && <p role="alert" className="mb-3 text-sm text-[#934620]">{error}</p>}
      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((plan) => {
          const isCurrent = currentPlan === plan.slug;
          const isPendingTarget = planChange?.pendingPlanId === plan.id;
          const targetRank = planRank(plans, plan);
          const currentRank = currentPlanForRank ? planRank(plans, currentPlanForRank) : targetRank;
          return (
            <article key={plan.id} className={`rounded-2xl border bg-white p-4 text-[#533827] ${plan.highlight ? "border-[#C86432]/60" : "border-[#533827]/15"}`}>
              <h3 className="font-heading text-xl font-bold">{plan.name}</h3>
              {isCurrent && <p className="text-sm font-semibold text-[#4D6840]">Seu plano atual</p>}
              {!isCurrent && isPendingTarget && (
                <p className="text-sm font-semibold text-[#934620]">Mudança agendada</p>
              )}
              <p className="mt-2 text-sm">Até {plan.petLimit} {plan.petLimit === 1 ? "pet" : "pets"}</p>
              <ul className="my-3 space-y-1 text-sm">
                {displayedFeatures.filter((key) => plan.features[key].enabled).map((key) => (
                  <li key={key}>{featureCatalog[key].label}</li>
                ))}
              </ul>
              {plan.prices.map((price) => {
                const busyKey = planChange ? `${plan.id}:change` : `${plan.id}:${price.interval}`;
                return (
                  <div key={price.id} className="mt-2 space-y-1">
                    <p className="text-sm font-semibold">
                      {price.amountCents === 0 ? "Grátis" : `${formatBRL(price.amountCents)} por ${price.interval === "month" ? "mês" : "ano"}`}
                    </p>
                    {planChange && onPlanChange && !isCurrent && !isPendingTarget && price.interval === planChange.interval && (
                      <button
                        type="button"
                        className="club-button club-button-secondary"
                        disabled={Boolean(busy)}
                        onClick={() => void requestPlanChange(plan)}
                      >
                        {busy === busyKey
                          ? "Alterando…"
                          : targetRank > currentRank
                            ? `Fazer upgrade para ${plan.name}`
                            : plan.isDefault
                              ? `Migrar para o ${plan.name}`
                              : `Fazer downgrade para ${plan.name}`}
                      </button>
                    )}
                    {planChange && onPlanChange && !isCurrent && !isPendingTarget && price.interval !== planChange.interval && (
                      <p className="text-xs text-[#533827]/70">A troca mantém sua periodicidade atual ({planChange.interval === "month" ? "mensal" : "anual"}).</p>
                    )}
                    {isPendingTarget && (
                      <p className="text-xs text-[#533827]/70">Vale a partir da próxima renovação.</p>
                    )}
                    {!planChange && allowCheckout && !isCurrent && price.amountCents > 0 && (
                      <button
                        type="button"
                        className="club-button club-button-secondary"
                        disabled={Boolean(busy)}
                        onClick={() => void startCheckout(plan.id, price.interval)}
                      >
                        {busy === busyKey ? "Abrindo…" : `Assinar ${price.interval === "month" ? "mensal" : "anual"}`}
                      </button>
                    )}
                    {!planChange && !allowCheckout && signupUrl && !isCurrent && price.amountCents > 0 && (
                      <Link className="club-button club-button-secondary" href={signupUrl}>
                        Assinar {price.interval === "month" ? "mensal" : "anual"}
                      </Link>
                    )}
                  </div>
                );
              })}
              {plan.isDefault && signupUrl && !planChange && (
                <Link className="club-button club-button-primary mt-4" href={signupUrl}>Começar no Essencial</Link>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
