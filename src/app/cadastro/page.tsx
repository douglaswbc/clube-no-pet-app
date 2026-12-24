import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import SignupForm from "@/components/SignupForm";
import { resolveSafeNext } from "@/lib/app-route";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Criar conta | Clube Nó Pet",
  robots: { index: false, follow: true },
};

type SignupSearchParams = {
  next?: string;
  ref?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
};

export default async function SignupPage({ searchParams }: { searchParams: Promise<SignupSearchParams> }) {
  const params = await searchParams;
  const next = resolveSafeNext(params.next);
  if (await getSessionUser({ allowRestricted: true })) redirect(next ?? "/app");
  return (
    <SignupForm
      next={next}
      referralCode={params.ref || ""}
      utmSource={params.utm_source || ""}
      utmMedium={params.utm_medium || ""}
      utmCampaign={params.utm_campaign || ""}
      utmContent={params.utm_content || ""}
      utmTerm={params.utm_term || ""}
    />
  );
}
