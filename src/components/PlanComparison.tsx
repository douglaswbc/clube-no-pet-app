"use client";
import Link from "next/link";
import { useState } from "react";
import { featureCatalog, type FeatureKey } from "@/lib/features";
import { formatBRL } from "@/lib/money";
import type { PlanView } from "@/lib/plans";

const displayedFeatures: FeatureKey[] = [
  "pet.qrcode", "pet.lost_mode", "pet.vaccination.basic", "pet.weight",
  "pet.reminders", "pet.documents", "notification.push",
];

export default function PlanComparison({
  plans, currentPlan, signupUrl, allowCheckout = false,
}: {
  plans: PlanView[];
  currentPlan?: string;
  signupUrl?: string;
  allowCheckout?: boolean;
}) {
  const [referralCode, setReferralCode] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function startCheckout(planId: string, interval: "month" | "year") {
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

  return (
    <div>
      {allowCheckout && (
        <div className="mb-4 grid max-w-sm gap-1">
          <label htmlFor="plan-referral-code" className="text-sm font-semibold">
            Código de indicação (opcional)
          </label>
          <input
            id="plan-referral-code"
            className="min-h-11 rounded-xl border border-[#533827]/20 bg-white px-3 text-sm"
            value={referralCode}
            onChange={(event) => setReferralCode(event.target.value.toUpperCase())}
            maxLength={20}
            placeholder="NP-XXXXXX"
          />
          <p className="text-xs text-[#533827]/70">Quem tem um código de indicação válido ganha 30 dias grátis após o pagamento.</p>
        </div>
      )}
      {error && <p role="alert" className="mb-3 text-sm text-[#934620]">{error}</p>}
      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((plan) => (
          <article key={plan.id} className={`rounded-2xl border bg-white p-4 text-[#533827] ${plan.highlight ? "border-[#C86432]/60" : "border-[#533827]/15"}`}>
            <h3 className="font-heading text-xl font-bold">{plan.name}</h3>
            {currentPlan === plan.slug && <p className="text-sm font-semibold text-[#4D6840]">Seu plano atual</p>}
            <p className="mt-2 text-sm">Até {plan.petLimit} {plan.petLimit === 1 ? "pet" : "pets"}</p>
            <ul className="my-3 space-y-1 text-sm">
              {displayedFeatures.filter((key) => plan.features[key].enabled).map((key) => (
                <li key={key}>{featureCatalog[key].label}</li>
              ))}
            </ul>
            {plan.prices.map((price) => (
              <div key={price.id} className="mt-2 space-y-1">
                <p className="text-sm font-semibold">
                  {price.amountCents === 0 ? "Grátis" : `${formatBRL(price.amountCents)} por ${price.interval === "month" ? "mês" : "ano"}`}
                </p>
                {allowCheckout && currentPlan !== plan.slug && price.amountCents > 0 && (
                  <button
                    type="button"
                    className="club-button club-button-secondary"
                    disabled={Boolean(busy)}
                    onClick={() => void startCheckout(plan.id, price.interval)}
                  >
                    {busy === `${plan.id}:${price.interval}` ? "Abrindo…" : `Assinar ${price.interval === "month" ? "mensal" : "anual"}`}
                  </button>
                )}
              </div>
            ))}
            {plan.isDefault && signupUrl && (
              <Link className="club-button club-button-primary mt-4" href={signupUrl}>Começar no Essencial</Link>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
