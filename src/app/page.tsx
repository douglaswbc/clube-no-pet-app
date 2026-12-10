import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth";
import { formatCnpj, getLegalSettings, legalValue } from "@/lib/legal";
import { formatBRL } from "@/lib/money";
import { buildOffer, resolveSiteUrl, resolveStoreUrl } from "@/lib/site";
import LandingPage from "@/components/landing/LandingPage";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getLegalSettings();
  const offer = buildOffer(settings);
  const siteUrl = resolveSiteUrl(settings);
  const monthly = formatBRL(offer.monthlyCents);
  const annual = formatBRL(offer.annualCents);

  return {
    title: "Clube Nó Pet — cuidado, rotina e memórias do seu pet",
    description: `RG Oficial Pet com QR Code, lembretes de vacinas e consultas, guia de passeio positivo e receitas naturais. Assine por ${monthly}/mês ou ${annual}/ano, sem fidelidade.`,
    alternates: { canonical: siteUrl },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      url: siteUrl,
      siteName: "Clube Nó Pet",
      title: "Clube Nó Pet — cuidado, rotina e memórias do seu pet",
      description:
        "RG Oficial Pet com QR Code, lembretes de saúde, passeio positivo e receitas naturais em um só lugar.",
      images: [{ url: "/icons/icon-512x512.png", width: 512, height: 512, alt: "Clube Nó Pet" }],
    },
  };
}

export default async function HomePage() {
  const [user, settings] = await Promise.all([
    getSessionUser({ allowRestricted: true }),
    getLegalSettings(),
  ]);

  return (
    <LandingPage
      loggedIn={Boolean(user)}
      offer={buildOffer(settings)}
      siteUrl={resolveSiteUrl(settings)}
      storeUrl={resolveStoreUrl(settings)}
      companyName={legalValue(settings, "companyName")}
      cnpj={formatCnpj(legalValue(settings, "cnpj"))}
      supportEmail={legalValue(settings, "supportEmail")}
    />
  );
}
