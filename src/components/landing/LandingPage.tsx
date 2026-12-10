import LandingHeader from "@/components/landing/LandingHeader";
import LandingHero from "@/components/landing/LandingHero";
import LandingPricing from "@/components/landing/LandingPricing";
import LandingAffiliates from "@/components/landing/LandingAffiliates";
import LandingFaq from "@/components/landing/LandingFaq";
import LandingCta from "@/components/landing/LandingCta";
import LandingFooter from "@/components/landing/LandingFooter";
import {
  LandingAudience,
  LandingFeatures,
  LandingHowItWorks,
  LandingPains,
} from "@/components/landing/LandingSections";
import type { Offer } from "@/lib/site";

interface LandingPageProps {
  loggedIn: boolean;
  offer: Offer;
  siteUrl: string;
  storeUrl: string;
  companyName: string;
  cnpj: string;
  supportEmail: string;
}

export default function LandingPage({
  loggedIn,
  offer,
  siteUrl,
  storeUrl,
  companyName,
  cnpj,
  supportEmail,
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
        url: offer.monthlyUrl,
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
        url: offer.annualUrl,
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
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-[#533827] focus:shadow-card"
      >
        Pular para o conteúdo
      </a>

      <LandingHeader loggedIn={loggedIn} />

      <main id="conteudo">
        <LandingHero loggedIn={loggedIn} offer={offer} />
        <LandingPains />
        <LandingFeatures />
        <LandingHowItWorks />
        <LandingAudience />
        <LandingPricing loggedIn={loggedIn} offer={offer} />
        <LandingAffiliates offer={offer} />
        <LandingFaq offer={offer} />
        <LandingCta loggedIn={loggedIn} offer={offer} />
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
