import Link from "next/link";
import { ArrowRight, Coins, Handshake, Megaphone, Share2 } from "lucide-react";
import type { Offer } from "@/lib/site";

export default function LandingAffiliates({ offer }: { offer: Offer }) {
  const highlights = [
    { icon: Coins, label: "Comissão recorrente" },
    { icon: Share2, label: "Cookie eterno" },
    { icon: Megaphone, label: "Materiais prontos" },
    { icon: Handshake, label: "Aprovação em até 48h" },
  ];

  return (
    <section id="parcerias" className="scroll-mt-20 bg-[#F3F5EE]">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <div className="grid gap-8 rounded-3xl border border-[#8C9A76]/35 bg-white p-6 shadow-artesanal sm:p-9 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#934620]">Programa de afiliados</p>
            <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight text-[#533827] sm:text-4xl">
              Indique o clube. Ganhe todo mês.
            </h2>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-[#533827]/80">
              Se você fala com tutores de cães e gatos, transforme essa audiência em receita recorrente. No
              plano mensal, são <strong>{offer.firstPercent}% na primeira cobrança</strong> e{" "}
              <strong>{offer.recurringPercent}% em cada renovação</strong>, enquanto o assinante continuar
              ativo. No plano anual, <strong>{offer.annualPercent}% sobre a venda</strong>.
            </p>

            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {highlights.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-2 text-sm font-semibold text-[#3F4A32]">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#8C9A76]/20 text-[#4D6840]">
                    <Icon aria-hidden="true" className="h-4 w-4" />
                  </span>
                  {label}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-[#8C9A76]/30 bg-[#FAF7F2] p-5">
            <p className="font-heading text-lg font-bold text-[#533827]">Para quem é</p>
            <p className="mt-1 text-sm leading-relaxed text-[#533827]/80">
              Criadores de conteúdo de pet, veterinários, adestradores, pet sitters, banho e tosa e pet
              shops. Não é preciso ter milhões de seguidores — é preciso falar com tutores de verdade.
            </p>

            <Link href="/afiliados" className="club-button club-button-primary mt-5 min-h-13 w-full text-base">
              Quero ser afiliado
              <ArrowRight aria-hidden="true" className="h-5 w-5" />
            </Link>

            <p className="mt-3 text-center text-[11px] font-semibold text-[#533827]/60">
              Comissões processadas e pagas pelo programa de afiliados
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
