import Link from "next/link";
import { ArrowRight, BadgeCheck, Check, CreditCard, ShieldCheck, Sparkles } from "lucide-react";
import { isExternalUrl, priceLabel } from "@/lib/site";

const included = [
  "RG Oficial Pet com QR Code, PNG e PDF",
  "Modo pet perdido com página pública de contato",
  "Lembretes ilimitados por e-mail e notificação",
  "Histórico de vacinas com anexos e controle de peso",
  "6 verificações mensais de saúde",
  "Guia de passeio positivo em 4 etapas",
  "8 receitas naturais para cães e gatos",
  "Favoritos e checklist sincronizados",
  "Aplicativo instalável na tela inicial",
  "Exportação e exclusão dos seus dados",
];

export default function LandingPricing({
  loggedIn,
  checkoutUrl,
}: {
  loggedIn: boolean;
  checkoutUrl: string;
}) {
  const href = loggedIn ? "/app" : checkoutUrl;
  const external = !loggedIn && isExternalUrl(href);

  return (
    <section id="preco" className="scroll-mt-20 border-y border-[#533827]/10 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#934620]">Preço simples</p>
          <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight text-[#533827] sm:text-4xl">
            Um plano. Tudo incluído.
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#533827]/80">
            Sem plano escondido, sem taxa de adesão. Menos de R$ 1 por dia para manter a rotina do
            seu pet organizada.
          </p>
        </div>

        <div className="mx-auto mt-10 max-w-xl">
          <div className="relative overflow-hidden rounded-3xl border-2 border-[#C86432]/35 bg-[#FAF7F2] p-6 shadow-card sm:p-8">
            <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[#DF8A58]/20 blur-2xl" />

            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#533827] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-[#FAF7F2]">
                  <Sparkles aria-hidden="true" className="h-3 w-3 text-[#DF8A58]" />
                  Plano único
                </span>
                <h3 className="mt-3 font-heading text-2xl font-bold text-[#533827]">Clube Nó Pet</h3>
                <p className="text-sm text-[#533827]/70">Acesso completo para todos os seus pets</p>
              </div>
              <BadgeCheck aria-hidden="true" className="h-8 w-8 shrink-0 text-[#4D6840]" />
            </div>

            <p className="mt-5 flex flex-wrap items-end gap-x-2">
              <span className="font-heading text-5xl font-bold tracking-tight text-[#533827]">{priceLabel}</span>
              <span className="pb-1.5 text-sm font-semibold text-[#533827]/65">por mês</span>
            </p>
            <p className="mt-1 text-xs font-semibold text-[#4D6840]">
              Sem fidelidade · cancele quando quiser
            </p>

            <ul className="mt-6 space-y-2.5 border-t border-[#533827]/10 pt-5">
              {included.map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm text-[#533827]/85">
                  <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#4D6840]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            {external ? (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="club-button club-button-primary mt-6 min-h-13 w-full text-base"
              >
                {loggedIn ? "Abrir meu clube" : `Assinar por ${priceLabel}/mês`}
                <ArrowRight aria-hidden="true" className="h-5 w-5" />
              </a>
            ) : (
              <Link href={href} className="club-button club-button-primary mt-6 min-h-13 w-full text-base">
                {loggedIn ? "Abrir meu clube" : `Assinar por ${priceLabel}/mês`}
                <ArrowRight aria-hidden="true" className="h-5 w-5" />
              </Link>
            )}

            <div className="mt-4 rounded-2xl border border-[#8C9A76]/30 bg-[#F3F5EE] p-4">
              <p className="flex items-start gap-2 text-xs leading-relaxed text-[#3F4A32]">
                <ShieldCheck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  <strong className="font-heading">7 dias de garantia.</strong> Se não fizer sentido
                  para você, peça o reembolso integral pela Hotmart ou pelo suporte dentro do prazo
                  do Código de Defesa do Consumidor.
                </span>
              </p>
            </div>

            <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[#533827]/60">
              <CreditCard aria-hidden="true" className="h-3.5 w-3.5" />
              Pagamento processado pela Hotmart em ambiente seguro
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
