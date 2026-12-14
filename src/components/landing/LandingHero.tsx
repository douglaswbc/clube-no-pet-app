import Link from "next/link";
import { ArrowRight, Check, CreditCard, Leaf, ShieldCheck, Sparkles, Star } from "lucide-react";
import RgPetMockup from "@/components/landing/RgPetMockup";
import { formatBRL } from "@/lib/money";
import { isExternalUrl, type Offer } from "@/lib/site";

export default function LandingHero({
  loggedIn,
  offer,
  freeSignup = false,
}: {
  loggedIn: boolean;
  offer: Offer;
  freeSignup?: boolean;
}) {
  const primaryHref = loggedIn ? "/app" : "/cadastro";
  const external = !loggedIn && !freeSignup && isExternalUrl(primaryHref);
  const monthlyLabel = formatBRL(offer.monthlyCents);
  const annualLabel = formatBRL(offer.annualCents);

  return (
    <section className="relative overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute -left-24 top-8 h-72 w-72 rounded-full bg-[#DF8A58]/15 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-[#8C9A76]/20 blur-3xl" />

      <div className="relative mx-auto grid max-w-6xl gap-14 px-4 pb-16 pt-10 sm:pt-14 lg:grid-cols-[1.02fr_0.98fr] lg:items-center lg:gap-10 lg:pb-24 lg:pt-20">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8C9A76]/30 bg-[#8C9A76]/15 px-3 py-1.5 text-xs font-bold text-[#4D6840]">
            <PawDot />
            Feito para tutores de cães e gatos
          </span>

          <h1 className="mt-5 font-heading text-4xl font-bold leading-[1.08] tracking-tight text-[#533827] sm:text-5xl lg:text-[3.4rem]">
            Seu pet protegido.
            <span className="relative mt-1 block text-[#9D4825]">
              Sua tranquilidade em dia.
              <RopeUnderline />
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-[#533827]/85 sm:text-lg">
            RG oficial com QR Code, lembretes de vacinas e consultas, guia de passeio positivo e
            receitas naturais. Tudo o que você precisa para cuidar bem — em um só lugar, no celular.
          </p>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
            {external ? (
              <a
                href={primaryHref}
                target="_blank"
                rel="noopener noreferrer"
                className="club-button club-button-primary min-h-13 px-6 text-base shadow-card"
              >
                {loggedIn ? "Abrir meu clube" : freeSignup ? "Cadastrar meu pet grátis" : `Quero assinar por ${monthlyLabel}`}
                <ArrowRight aria-hidden="true" className="h-5 w-5" />
              </a>
            ) : (
              <Link href={primaryHref} className="club-button club-button-primary min-h-13 px-6 text-base shadow-card">
                {loggedIn ? "Abrir meu clube" : freeSignup ? "Cadastrar meu pet grátis" : `Quero assinar por ${monthlyLabel}`}
                <ArrowRight aria-hidden="true" className="h-5 w-5" />
              </Link>
            )}

            <a href="#como-funciona" className="club-button club-button-secondary min-h-13 px-5 text-base">
              Conhecer como funciona
            </a>
          </div>

          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-[#533827]/80">
            <li className="inline-flex items-center gap-1.5">
              <Check aria-hidden="true" className="h-4 w-4 text-[#4D6840]" />
              {freeSignup ? "Conta grátis sem cartão" : `${monthlyLabel}/mês ou ${annualLabel}/ano`}
            </li>
            <li className="inline-flex items-center gap-1.5">
              <Check aria-hidden="true" className="h-4 w-4 text-[#4D6840]" /> Sem precisar baixar aplicativo
            </li>
            <li className="inline-flex items-center gap-1.5">
              <Check aria-hidden="true" className="h-4 w-4 text-[#4D6840]" /> 7 dias de garantia
            </li>
          </ul>

          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#533827]/10 pt-5 text-[11px] font-semibold text-[#533827]/65">
            <span className="inline-flex items-center gap-1.5">
              <CreditCard aria-hidden="true" className="h-4 w-4 text-[#C86432]" /> Pagamento seguro pela Hotmart
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Star aria-hidden="true" className="h-4 w-4 text-[#C86432]" /> Feito pelo Ateliê Nó Pet
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Leaf aria-hidden="true" className="h-4 w-4 text-[#C86432]" /> Conteúdo com base em rotina real
            </span>
          </div>
        </div>

        <RgPetMockup />
      </div>
    </section>
  );
}

function PawDot() {
  return (
    <span aria-hidden="true" className="flex h-4 w-4 items-center justify-center rounded-full bg-[#4D6840]/15 text-[10px]">
      <Sparkles className="h-3 w-3" />
    </span>
  );
}

function RopeUnderline() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 300 14"
      preserveAspectRatio="none"
      className="absolute -bottom-1 left-0 h-2.5 w-full text-[#DF8A58]/70"
    >
      <path
        d="M2 9C55 3 105 3 150 7c45 4 92 4 148-2"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="1 7"
      />
    </svg>
  );
}
