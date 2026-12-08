import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MapPin, PawPrint, Phone } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatCep } from "@/lib/pet-address";
import { formatPetId, recoveryDialNumber } from "@/lib/pet-recovery";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Identificação do pet | Clube Nó Pet",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const tokenPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export default async function FoundPetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!tokenPattern.test(token)) notFound();

  const pet = await prisma.pet.findUnique({
    where: { recoveryToken: token },
    select: {
      id: true,
      name: true,
      species: true,
      recoveryShareAddress: true,
      recoveryShareContact: true,
      emergencyPhone: true,
      user: { select: { nome: true } },
      addressStreet: true,
      addressNumber: true,
      addressComplement: true,
      addressNeighborhood: true,
      addressCity: true,
      addressState: true,
      cep: true,
    },
  });
  if (!pet) notFound();

  const dialNumber = pet.recoveryShareContact ? recoveryDialNumber(pet.emergencyPhone) : "";
  const contactNumber = dialNumber.replace(/^(\+55)(\d{2})(\d{4,5})(\d{4})$/, "$1 ($2) $3-$4");
  const addressLines = [
    [pet.addressStreet, pet.addressNumber, pet.addressComplement].filter(Boolean).join(", "),
    [pet.addressNeighborhood, [pet.addressCity, pet.addressState].filter(Boolean).join(" – ")].filter(Boolean).join(" · "),
    pet.cep && `CEP ${formatCep(pet.cep)}`,
  ].filter(Boolean);
  const mapAddress = [
    [pet.addressStreet, pet.addressNumber].filter(Boolean).join(", "),
    pet.addressNeighborhood,
    [pet.addressCity, pet.addressState].filter(Boolean).join(" - "),
    pet.cep && formatCep(pet.cep),
  ].filter(Boolean).join(", ");
  const mapUrl = pet.recoveryShareAddress && mapAddress
    ? `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: `${mapAddress}, Brasil` })}`
    : "";

  return (
    <main className="mx-auto max-w-lg px-4 py-8 sm:py-16">
      <section className="rounded-3xl border border-[#533827]/15 bg-white p-6 shadow-card sm:p-8">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F8ECE3] text-[#934620]">
          <PawPrint aria-hidden="true" className="h-6 w-6" />
        </div>
        <p className="text-sm font-semibold text-[#934620]">Encontrou este pet?</p>
        <h1 className="mt-1 break-words font-heading text-3xl font-bold">{pet.name}</h1>
        <p className="mt-2 text-sm text-[#533827]/80">{pet.species} · RG Nº {formatPetId(pet.id)}</p>
        {dialNumber && (
          <section aria-labelledby="found-pet-contact" className="mt-6 rounded-2xl bg-[#FAF7F2] p-4">
            <h2 id="found-pet-contact" className="font-heading font-bold">Contato do tutor</h2>
            <p className="mt-1 break-words text-sm">{pet.user.nome}</p>
            <p className="mt-1 text-sm">{contactNumber}</p>
            <a href={`tel:${dialNumber}`} className="club-button club-button-primary mt-3">
              <Phone aria-hidden="true" className="h-4 w-4" />
              Ligar para o tutor
            </a>
          </section>
        )}
        {pet.recoveryShareAddress && addressLines.length > 0 && (
          <section aria-labelledby="found-pet-address" className="mt-6 rounded-2xl bg-[#FAF7F2] p-4">
            <h2 id="found-pet-address" className="flex items-center gap-2 font-heading font-bold">
              <MapPin aria-hidden="true" className="h-5 w-5 text-[#934620]" />
              Endereço informado pelo tutor
            </h2>
            <address className="mt-2 break-words text-sm leading-relaxed not-italic">
              {addressLines.map((line, index) => <div key={index}>{line}</div>)}
            </address>
            {mapUrl && (
              <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="club-button club-button-secondary mt-3">
                <MapPin aria-hidden="true" className="h-4 w-4" />
                Abrir no mapa
              </a>
            )}
          </section>
        )}
      </section>
    </main>
  );
}
