import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlertTriangle, HeartHandshake, MapPin, PawPrint, Phone, Syringe } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatCep } from "@/lib/pet-address";
import { formatPetId, recoveryDialNumber } from "@/lib/pet-recovery";
import PetSightingPanel from "@/components/tabs/PetSightingPanel";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Identificação do pet | Clube Nó Pet",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const tokenPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function formatDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

export default async function FoundPetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!tokenPattern.test(token)) notFound();

  const pet = await prisma.pet.findUnique({
    where: { recoveryToken: token },
    select: {
      id: true,
      name: true,
      species: true,
      breed: true,
      notes: true,
      recoveryShareAddress: true,
      recoveryShareContact: true,
      recoveryShareEmergency: true,
      recoveryShareVaccines: true,
      recoveryShareNotes: true,
      emergencyPhone: true,
      lostMode: true,
      lostSince: true,
      updatedAt: true,
      lostMessage: true,
      lastSeenAt: true,
      lastSeenNote: true,
      lastSeenMapUrl: true,
      user: { select: { nome: true } },
      tutors: {
        orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
        select: { name: true, phone: true, role: true, isPrimary: true, shareContact: true },
      },
      addressStreet: true,
      addressNumber: true,
      addressComplement: true,
      addressNeighborhood: true,
      addressCity: true,
      addressState: true,
      cep: true,
      emergencyInfo: {
        select: {
          vetName: true,
          vetClinic: true,
          vetPhone: true,
          microchip: true,
          bloodType: true,
          allergies: true,
          insurance: true,
        },
      },
      vaccinations: {
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        take: 8,
        select: { id: true, name: true, date: true, nextDueDate: true },
      },
    },
  });
  if (!pet) notFound();

  const dialNumber = pet.recoveryShareContact ? recoveryDialNumber(pet.emergencyPhone) : "";
  const tutorContacts = pet.recoveryShareContact
    ? pet.tutors
        .filter((tutor) => tutor.shareContact)
        .map((tutor) => ({ ...tutor, dial: recoveryDialNumber(tutor.phone) }))
        .filter((tutor) => tutor.dial)
    : [];
  const contacts = tutorContacts.length
    ? tutorContacts
    : pet.tutors.length === 0 && dialNumber
      ? [{ name: pet.user.nome, role: "Tutor", isPrimary: true, dial: dialNumber }]
      : [];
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
  const emergency = pet.emergencyInfo;
  const hasEmergency = emergency && Object.values(emergency).some(Boolean);

  return (
    <main className="mx-auto max-w-lg px-4 py-8 sm:py-16">
      {pet.lostMode && (
        <section className="mb-4 rounded-3xl border-2 border-[#C86432] bg-[#F8ECE3] p-5 shadow-card" aria-labelledby="lost-banner">
          <h2 id="lost-banner" className="flex items-center gap-2 font-heading text-xl font-extrabold text-[#934620]">
            <AlertTriangle aria-hidden="true" className="h-6 w-6" />
            Este pet está perdido
          </h2>
          {pet.lostSince && <p className="mt-1 text-xs font-semibold text-[#533827]/75">Perdido desde {formatDate(pet.lostSince)}.</p>}
          {pet.lostMessage && <p className="mt-2 break-words text-sm font-semibold">{pet.lostMessage}</p>}
          {pet.lastSeenAt && (
            <p className="mt-2 break-words text-sm">Último local: <strong>{pet.lastSeenAt}</strong></p>
          )}
          {pet.lastSeenNote && <p className="mt-1 break-words text-sm text-[#533827]/80">{pet.lastSeenNote}</p>}
          {pet.lastSeenMapUrl && (
            <a href={pet.lastSeenMapUrl} target="_blank" rel="noopener noreferrer" className="club-button club-button-primary mt-3">
              <MapPin aria-hidden="true" className="h-4 w-4" />
              Ver último local no mapa
            </a>
          )}
        </section>
      )}

      <section aria-labelledby="found-pet-help" className="mb-4 rounded-3xl border border-[#8C9A76]/40 bg-[#F3F5EE] p-5 shadow-card">
        <h2 id="found-pet-help" className="flex items-center gap-2 font-heading text-lg font-bold text-[#3F4A32]">
          <HeartHandshake aria-hidden="true" className="h-5 w-5" />
          Como ajudar
        </h2>
        <ul className="mt-2 list-decimal space-y-1 pl-5 text-sm text-[#3F4A32]">
          <li>Mantenha o pet em um local seguro e ofereça água, sem forçar aproximação.</li>
          <li>Não persiga o animal; aproxime-se com calma e voz baixa.</li>
          <li>Se não encontrar o tutor, leve-o a um veterinário para verificar o microchip.</li>
        </ul>
        {contacts.length === 0 && (
          <p className="mt-2 text-sm text-[#3F4A32]">
            O tutor não compartilhou contatos públicos nesta identificação. O veterinário também pode ajudar a
            localizar a família pelo microchip.
          </p>
        )}
      </section>

      <section className="rounded-3xl border border-[#533827]/15 bg-white p-6 shadow-card sm:p-8">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F8ECE3] text-[#934620]">
          <PawPrint aria-hidden="true" className="h-6 w-6" />
        </div>
        <p className="text-sm font-semibold text-[#934620]">Identificação do pet</p>
        <h1 className="mt-1 break-words font-heading text-3xl font-bold">{pet.name}</h1>
        <p className="mt-2 text-sm text-[#533827]/80">
          {pet.species}
          {pet.breed && ` · ${pet.breed}`} · RG Nº {formatPetId(pet.id)}
        </p>
        <p className="mt-1 text-xs text-[#533827]/65">
          Identificação atualizada em {pet.updatedAt.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}.
        </p>

        {contacts.length > 0 && (
          <section aria-labelledby="found-pet-contact" className="mt-6 rounded-2xl bg-[#FAF7F2] p-4">
            <h2 id="found-pet-contact" className="font-heading font-bold">Contato dos tutores</h2>
            <div className="mt-2 space-y-3">
              {contacts.map((tutor) => {
                const formatted = tutor.dial.replace(/^(\+55)(\d{2})(\d{4,5})(\d{4})$/, "$1 ($2) $3-$4");
                return (
                  <div key={`${tutor.name}-${tutor.dial}`} className="rounded-xl border border-[#533827]/10 bg-white p-3">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                      <span className="break-words">{tutor.name}</span>
                      {tutor.isPrimary && (
                        <span className="rounded-full bg-[#8C9A76]/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                          Principal
                        </span>
                      )}
                    </p>
                    <p className="mt-1 text-sm">{formatted}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <a href={`tel:${tutor.dial}`} className="club-button club-button-primary">
                        <Phone aria-hidden="true" className="h-4 w-4" />
                        Ligar
                      </a>
                      <a
                        href={`https://wa.me/${tutor.dial.replace("+", "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="club-button club-button-secondary"
                      >
                        WhatsApp
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <PetSightingPanel token={token} petName={pet.name} lostMode={pet.lostMode} />

        {pet.recoveryShareEmergency && hasEmergency && (
          <section aria-labelledby="found-pet-emergency" className="mt-6 rounded-2xl bg-[#FAF7F2] p-4">
            <h2 id="found-pet-emergency" className="font-heading font-bold">Informações de emergência</h2>
            <dl className="mt-2 space-y-2 text-sm">
              {emergency?.allergies && (
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wide text-[#C86432]">Alergias</dt>
                  <dd className="break-words">{emergency.allergies}</dd>
                </div>
              )}
              {emergency?.microchip && (
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wide text-[#C86432]">Microchip</dt>
                  <dd className="break-words">{emergency.microchip}</dd>
                </div>
              )}
              {emergency?.bloodType && (
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wide text-[#C86432]">Tipo sanguíneo</dt>
                  <dd>{emergency.bloodType}</dd>
                </div>
              )}
              {emergency?.insurance && (
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wide text-[#C86432]">Plano de saúde</dt>
                  <dd className="break-words">{emergency.insurance}</dd>
                </div>
              )}
              {(emergency?.vetName || emergency?.vetClinic || emergency?.vetPhone) && (
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wide text-[#C86432]">Veterinário</dt>
                  <dd className="break-words">
                    {[emergency?.vetName, emergency?.vetClinic].filter(Boolean).join(" · ")}
                  </dd>
                  {emergency?.vetPhone && (
                    <dd className="mt-1">
                      <a href={`tel:${emergency.vetPhone}`} className="font-semibold underline">
                        {emergency.vetPhone}
                      </a>
                    </dd>
                  )}
                </div>
              )}
            </dl>
          </section>
        )}

        {pet.recoveryShareVaccines && pet.vaccinations.length > 0 && (
          <section aria-labelledby="found-pet-vaccines" className="mt-6 rounded-2xl bg-[#FAF7F2] p-4">
            <h2 id="found-pet-vaccines" className="flex items-center gap-2 font-heading font-bold">
              <Syringe aria-hidden="true" className="h-5 w-5 text-[#934620]" />
              Vacinas
            </h2>
            <ul className="mt-2 space-y-1 text-sm">
              {pet.vaccinations.map((vaccine) => (
                <li key={vaccine.id} className="break-words">
                  <strong>{vaccine.name}</strong>
                  {vaccine.date && ` · ${formatDate(vaccine.date)}`}
                  {vaccine.nextDueDate && ` · próxima ${formatDate(vaccine.nextDueDate)}`}
                </li>
              ))}
            </ul>
          </section>
        )}

        {pet.recoveryShareNotes && pet.notes && (
          <section className="mt-6 rounded-2xl bg-[#FAF7F2] p-4">
            <h2 className="font-heading font-bold">Cuidados e observações</h2>
            <p className="mt-1 break-words text-sm leading-relaxed">{pet.notes}</p>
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
