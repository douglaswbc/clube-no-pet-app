import LandingHeader from "@/components/landing/LandingHeader";
import LandingHero from "@/components/landing/LandingHero";
import LandingPricing from "@/components/landing/LandingPricing";
import LandingAffiliates from "@/components/landing/LandingAffiliates";
import LandingFaq from "@/components/landing/LandingFaq";
import LandingCta from "@/components/landing/LandingCta";
import LandingFooter from "@/components/landing/LandingFooter";
import {
  LandingAudience,
  LandingDemo,
  LandingFeatures,
  LandingHowItWorks,
  LandingPains,
} from "@/components/landing/LandingSections";
import type { Offer } from "@/lib/site";
import { effectivePriceCents, type PlanView } from "@/lib/plans";
import { ShieldCheck } from "lucide-react";
import PlanComparison from "@/components/PlanComparison";

interface LandingPageProps {
  loggedIn: boolean;
  offer: Offer;
  siteUrl: string;
  storeUrl: string;
  companyName: string;
  cnpj: string;
  supportEmail: string;
  plans?: PlanView[];
}

export default function LandingPage({
  loggedIn,
  offer,
  siteUrl,
  storeUrl,
  companyName,
  cnpj,
  supportEmail,
  plans,
}: LandingPageProps) {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: "Clube Nó Pet",
    description:
      "Assinatura com RG Oficial Pet, lembretes de saúde, guia de passeio positivo e receitas naturais para cães e gatos.",
    image: `${siteUrl}/icons/icon-512x512.png`,
    brand: { "@type": "Brand", name: "Ateliê Nó Pet" },
    offers: [
      {
        "@type": "Offer",
        name: "Plano mensal",
        url: `${siteUrl}/cadastro`,
        priceCurrency: "BRL",
        price: (offer.monthlyCents / 100).toFixed(2),
        availability: "https://schema.org/InStock",
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: (offer.monthlyCents / 100).toFixed(2),
          priceCurrency: "BRL",
          billingDuration: "P1M",
        },
      },
      {
        "@type": "Offer",
        name: "Plano anual",
        url: `${siteUrl}/cadastro`,
        priceCurrency: "BRL",
        price: (offer.annualCents / 100).toFixed(2),
        availability: "https://schema.org/InStock",
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: (offer.annualCents / 100).toFixed(2),
          priceCurrency: "BRL",
          billingDuration: "P1Y",
        },
      },
    ],
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2]">
      {!plans && <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />}
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-[#533827] focus:shadow-card"
      >
        Pular para o conteúdo
      </a>

      <LandingHeader loggedIn={loggedIn} freeSignup={Boolean(plans)} />

      <main id="conteudo">
        <LandingHero loggedIn={loggedIn} offer={offer} freeSignup={Boolean(plans)} />
        <LandingPains />
        <LandingFeatures />
        <LandingHowItWorks />
        <LandingDemo />
        <LandingAudience />
        {plans ? (
          <section id="planos" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-12">
            <h2 className="mb-5 font-heading text-3xl font-bold text-[#533827]">Compare os planos</h2>
            <PlanComparison
              plans={plans.map((plan) => ({
                ...plan,
                prices: plan.prices.map((price) => ({ ...price, amountCents: effectivePriceCents(price) })),
              }))}
              signupUrl={loggedIn ? "/app?tab=conta" : "/cadastro"}
              allowCheckout={loggedIn}
            />
          </section>
        ) : <LandingPricing loggedIn={loggedIn} offer={offer} />}
        {offer.affiliateUrl ? <LandingAffiliates offer={offer} /> : null}
        <LandingFaq offer={offer} />
                <section className="border-t border-[#533827]/10 bg-white">
          <div className="mx-auto max-w-6xl px-4 py-10">
            <div className="rounded-2xl border border-[#8C9A76]/30 bg-[#F3F5EE] p-5 text-sm text-[#3F4A32]">
              <p className="flex items-start gap-2"><ShieldCheck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" /><span><strong>Segurança e privacidade:</strong> a localização só é solicitada após ação explícita de quem acessa a identificação. Coordenadas não aparecem na página pública. Não fazemos rastreamento contínuo/GPS em tempo real e não prometemos recuperação garantida.</span></p>
            </div>
          </div>
        </section>
        <LandingCta loggedIn={loggedIn} freeSignup={true} />
      </main>

      <LandingFooter
        companyName={companyName}
        cnpj={cnpj}
        supportEmail={supportEmail}
        storeUrl={storeUrl}
        affiliateHref="/afiliados"
      />
    </div>
  );
}
