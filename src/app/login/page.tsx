import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import LoginScreen from "@/components/LoginScreen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Entrar | Clube Nó Pet",
  description: "Acesse a área exclusiva de membros do Clube Nó Pet.",
  robots: { index: false, follow: true },
};

export default async function LoginPage() {
  const user = await getSessionUser({ allowRestricted: true });
  if (user) redirect("/app");

  return <LoginScreen freeSignup={process.env.FREEMIUM_PREVIEW_ENABLED === "true"} />;
}
