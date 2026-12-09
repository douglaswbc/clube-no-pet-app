import { getSessionUser } from "@/lib/auth";
import ClubeNoPetApp from "@/components/ClubeNoPetApp";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [user, params] = await Promise.all([getSessionUser({ allowRestricted: true }), searchParams]);

  return (
    <ClubeNoPetApp
      initialUser={
        user
          ? {
              id: user.id,
              email: user.email,
              nome: user.nome,
              membership: user.membership,
              termsAcceptedAt: user.termsAcceptedAt ? user.termsAcceptedAt.toISOString() : null,
              termsVersion: user.termsVersion,
            }
          : null
      }
      initialTab={params?.tab}
    />
  );
}
