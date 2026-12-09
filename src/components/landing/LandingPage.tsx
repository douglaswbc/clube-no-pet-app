import LandingHeader from "@/components/landing/LandingHeader";
import LandingHero from "@/components/landing/LandingHero";
import LandingPricing from "@/components/landing/LandingPricing";
import LandingFaq from "@/components/landing/LandingFaq";
import LandingCta from "@/components/landing/LandingCta";
import LandingFooter from "@/components/landing/LandingFooter";
import {
  LandingAudience,
  LandingFeatures,
  LandingHowItWorks,
  LandingPains,
} from "@/components/landing/LandingSections";
import { priceAmount, siteUrl } from "@/lib/site";

interface LandingPageProps {
  loggedIn: boolean;
  checkoutUrl: string;
  storeUrl: string;
  companyName: string;
  cnpj: string;
  supportEmail: string;
}

export default function LandingPage({
  loggedIn,
  checkoutUrl,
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
      "Assinatura mensal com RG Oficial Pet, lembretes de saúde, guia de passeio positivo e receitas naturais para cães e gatos.",
    image: `${siteUrl}/icons/icon-512x512.png`,
    brand: { "@type": "Brand", name: "Ateliê Nó Pet" },
    offers: {
      "@type": "Offer",
      url: siteUrl,
      priceCurrency: "BRL",
      price: priceAmount,
      availability: "https://schema.org/InStock",
    },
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

      <LandingHeader loggedIn={loggedIn} checkoutUrl={checkoutUrl} />

      <main id="conteudo">
        <LandingHero loggedIn={loggedIn} checkoutUrl={checkoutUrl} />
        <LandingPains />
        <LandingFeatures />
        <LandingHowItWorks />
        <LandingAudience />
        <LandingPricing loggedIn={loggedIn} checkoutUrl={checkoutUrl} />
        <LandingFaq />
        <LandingCta loggedIn={loggedIn} checkoutUrl={checkoutUrl} />
      </main>

      <LandingFooter
        companyName={companyName}
        cnpj={cnpj}
        supportEmail={supportEmail}
        storeUrl={storeUrl}
      />
    </div>
  );
}
