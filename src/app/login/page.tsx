import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { resolveSafeNext } from "@/lib/app-route";
import LoginScreen from "@/components/LoginScreen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Entrar | Clube Nó Pet",
  description: "Acesse a área exclusiva de membros do Clube Nó Pet.",
  robots: { index: false, follow: true },
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [user, params] = await Promise.all([
    getSessionUser({ allowRestricted: true }),
    searchParams,
  ]);
  const next = resolveSafeNext(params?.next);
  if (user) redirect(next ?? "/app");

  return <LoginScreen freeSignup={process.env.FREEMIUM_PREVIEW_ENABLED === "true"} next={next} />;
}
