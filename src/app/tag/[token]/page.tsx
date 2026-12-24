import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { petRecoveryTokenPattern } from "@/lib/pet-sighting";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Identificação Clube Nó Pet",
  robots: { index: false, follow: false },
};

function isToken(value: string) {
  return /^[a-f0-9]{32,64}$/i.test(value);
}

export default async function TagPage({ params }: { params: Promise<{ token: string }> }) {
  const { token: raw } = await params;
  const token = raw?.trim();
  if (!token || !isToken(token)) notFound();

  const tag = await prisma.tag.findUnique({
    where: { publicToken: token },
    select: { status: true, pet: { select: { recoveryToken: true, lostMode: true, name: true } } },
  });
  if (!tag) notFound();

  // Blocked/revoked/replaced tags must not expose the previous pet.
  if (["blocked", "revoked", "replaced"].includes(tag.status)) {
    return (
      <main className="mx-auto max-w-lg px-4 py-10">
        <div className="club-card space-y-3">
          <h1 className="font-heading text-2xl font-bold text-brand-brown">Esta tag não está ativa</h1>
          <p className="text-sm text-[#533827]/80">Esta identificação foi bloqueada, substituída ou revogada. Se você encontrou um pet, procure outro canal de contato na coleira ou leve o animal a um local seguro.</p>
        </div>
      </main>
    );
  }

  // Linked tag: send to the existing public recovery page (preserves current QR/NFC behavior).
  if (tag.status === "linked" && tag.pet?.recoveryToken && petRecoveryTokenPattern.test(tag.pet.recoveryToken)) {
    redirect("/encontrado/" + tag.pet.recoveryToken);
  }

  if (tag.status === "linked") {
    return (
      <main className="mx-auto max-w-lg px-4 py-10">
        <div className="club-card space-y-3">
          <h1 className="font-heading text-2xl font-bold text-brand-brown">Identificação desativada</h1>
          <p className="text-sm text-[#533827]/80">Esta tag está vinculada a um pet, mas o tutor desativou a identificação pública dela. Se você encontrou um pet, procure outro canal de contato na coleira, leve o animal a um local seguro e, se possível, a um veterinário para verificar o microchip.</p>
        </div>
      </main>
    );
  }

  // Not linked/activated yet: no personal data.
  return (
    <main className="mx-auto max-w-lg px-4 py-10">
      <div className="club-card space-y-3">
        <h1 className="font-heading text-2xl font-bold text-brand-brown">Tag Clube Nó Pet</h1>
        <p className="text-sm text-[#533827]/80">Esta tag ainda não foi vinculada a um pet. Se você é o tutor, entre na sua conta do Clube Nó Pet para ativar e vincular a tag com o código de ativação.</p>
        <a className="club-button club-button-primary inline-flex" href="/login">Entrar para ativar</a>
      </div>
    </main>
  );
}
