import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import ClubeNoPetApp from "@/components/ClubeNoPetApp";

export const dynamic = "force-dynamic";

export default async function AppPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [user, params] = await Promise.all([getSessionUser({ allowRestricted: true }), searchParams]);

  if (!user) redirect("/login");

  return (
    <ClubeNoPetApp
      initialUser={{
        id: user.id,
        email: user.email,
        nome: user.nome,
        membership: user.membership,
        termsAcceptedAt: user.termsAcceptedAt ? user.termsAcceptedAt.toISOString() : null,
        termsVersion: user.termsVersion,
      }}
      initialTab={params?.tab}
    />
  );
}
