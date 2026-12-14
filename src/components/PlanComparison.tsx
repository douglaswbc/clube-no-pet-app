import Link from "next/link";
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
  return (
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
            <p key={price.id} className="mt-2 text-sm font-semibold">
              {price.amountCents === 0 ? "Grátis" : `${formatBRL(price.amountCents)} por ${price.interval === "month" ? "mês" : "ano"}`}
              {allowCheckout && currentPlan !== plan.slug && /^https:\/\/pay\.hotmart\.com\//i.test(price.checkoutUrl) && (
                <a className="ml-2 text-[#934620] underline" href={price.checkoutUrl} target="_blank" rel="noopener noreferrer">
                  Abrir oferta {price.interval === "month" ? "mensal" : "anual"}
                </a>
              )}
            </p>
          ))}
          {plan.isDefault && signupUrl && (
            <Link className="club-button club-button-primary mt-4" href={signupUrl}>Começar no Essencial</Link>
          )}
        </article>
      ))}
    </div>
  );
}
