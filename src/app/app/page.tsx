import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getLegalSettings } from "@/lib/legal";
import { resolveStoreUrl } from "@/lib/site";
import ClubeNoPetApp from "@/components/ClubeNoPetApp";

export const dynamic = "force-dynamic";

export default async function AppPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; petId?: string; section?: string }>;
}) {
  const [user, params, settings] = await Promise.all([
    getSessionUser({ allowRestricted: true }),
    searchParams,
    getLegalSettings(),
  ]);

  if (!user) redirect("/login");

  return (
    <ClubeNoPetApp
      showPlans={process.env.FREEMIUM_PREVIEW_ENABLED === "true"}
      storeUrl={resolveStoreUrl(settings)}
      initialUser={{
        id: user.id,
        email: user.email,
        nome: user.nome,
        membership: user.membership,
        termsAcceptedAt: user.termsAcceptedAt ? user.termsAcceptedAt.toISOString() : null,
        termsVersion: user.termsVersion,
      }}
      initialTab={params?.tab}
      initialPetId={params?.petId}
      initialRgSection={params?.section}
    />
  );
}
