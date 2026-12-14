import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth";
import { formatCnpj, getLegalSettings, legalValue } from "@/lib/legal";
import { formatBRL } from "@/lib/money";
import { buildOffer, resolveSiteUrl, resolveStoreUrl } from "@/lib/site";
import LandingPage from "@/components/landing/LandingPage";
import { getPublicPlans } from "@/lib/plans";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getLegalSettings();
  const offer = buildOffer(settings);
  const siteUrl = resolveSiteUrl(settings);
  const monthly = formatBRL(offer.monthlyCents);
  const annual = formatBRL(offer.annualCents);

  return {
    title: "Clube Nó Pet — Seu pet protegido. Sua tranquilidade em dia.",
    description: process.env.FREEMIUM_PREVIEW_ENABLED === "true"
      ? "Identificação digital inteligente, alertas de localização com consentimento e saúde do seu pet em um só lugar. Cadastre grátis, sem cartão de crédito."
      : `Identidade digital inteligente, alertas de localização com consentimento e saúde do pet em um só lugar. A partir de ${monthly}/mês ou ${annual}/ano.`,
    alternates: { canonical: siteUrl },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      url: siteUrl,
      siteName: "Clube Nó Pet",
      title: "Clube Nó Pet — Seu pet protegido. Sua tranquilidade em dia.",
      description:
        "Identidade Digital Pet, alertas de localização com consentimento e rotina de saúde do pet em um só lugar.",
      images: [{ url: "/icons/icon-512x512.png", width: 512, height: 512, alt: "Clube Nó Pet" }],
    },
  };
}

export default async function HomePage() {
  const [user, settings, plans] = await Promise.all([
    getSessionUser({ allowRestricted: true }),
    getLegalSettings(),
    process.env.FREEMIUM_PREVIEW_ENABLED === "true" ? getPublicPlans() : undefined,
  ]);

  return (
    <LandingPage
      loggedIn={Boolean(user)}
      plans={plans}
      offer={buildOffer(settings)}
      siteUrl={resolveSiteUrl(settings)}
      storeUrl={resolveStoreUrl(settings)}
      companyName={legalValue(settings, "companyName")}
      cnpj={formatCnpj(legalValue(settings, "cnpj"))}
      supportEmail={legalValue(settings, "supportEmail")}
    />
  );
}
