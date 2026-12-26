import Link from "next/link";
import { ArrowRight, BadgeCheck, Check, CreditCard, ShieldCheck, Sparkles } from "lucide-react";
import { formatBRL, monthlyFromAnnual } from "@/lib/money";
import type { Offer } from "@/lib/site";

/** Recursos disponíveis já no Essencial (gratuito) e, portanto, em todos os planos. */
const included = [
  "Identidade Digital Pet com QR Code, PNG e PDF",
  "Modo pet perdido com página pública de contato",
  "Guia de passeio positivo em 4 etapas",
  "8 receitas naturais para cães e gatos",
  "Favoritos e checklist sincronizados",
  "Aplicativo instalável na tela inicial",
  "Exportação e exclusão dos seus dados",
];

/** Recursos liberados nos planos pagos (Proteção Plus e Família Pet). */
const paidIncluded = [
  "Histórico avançado de avistamentos e localizações",
  "Carteira de vacinação com anexos e controle de peso",
  "Lembretes recorrentes por e-mail e notificação",
  "Notificações push e preferências de aviso",
  "Exportação avançada da conta",
];

export default function LandingPricing({
  loggedIn,
  offer,
}: {
  loggedIn: boolean;
  offer: Offer;
}) {
  const monthlyLabel = formatBRL(offer.monthlyCents);
  const annualLabel = formatBRL(offer.annualCents);
  const annualMonthlyLabel = formatBRL(monthlyFromAnnual(offer.annualCents), { decimals: 2 });
  const savings = offer.monthlyCents * 12 - offer.annualCents;

  return (
    <section id="planos" className="scroll-mt-20 border-y border-[#533827]/10 bg-white">
      <div className="mx-auto max-w-5xl px-4 py-16 sm:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#934620]">Planos e preço</p>
          <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight text-[#533827] sm:text-4xl">
            Comece grátis. Evolua quando precisar.
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#533827]/80">
            O <strong>Essencial</strong> já entrega identidade, QR Code e modo perdido sem cartão. Nos
            planos pagos, você soma histórico completo, saúde e lembretes — e no anual paga 9 meses e
            leva 12.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <article className="flex flex-col rounded-3xl border border-[#533827]/15 bg-[#FAF7F2] p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center rounded-full bg-[#533827]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-[#533827]">
                  Mensal
                </span>
                <h3 className="mt-3 font-heading text-2xl font-bold text-[#533827]">No seu ritmo</h3>
              </div>
            </div>

            <p className="mt-5 flex flex-wrap items-end gap-x-2">
              <span className="font-heading text-5xl font-bold tracking-tight text-[#533827]">{monthlyLabel}</span>
              <span className="pb-1.5 text-sm font-semibold text-[#533827]/65">por mês</span>
            </p>
            <p className="mt-1 text-xs font-semibold text-[#4D6840]">
              Sem fidelidade · cancele quando quiser
            </p>

            <div className="mt-6 flex-1" />

            <PlanCta
              href={loggedIn ? "/app" : "/cadastro"}
              primary={false}
              label={loggedIn ? "Abrir meu clube" : "Assinar o mensal"}
            />
            <p className="mt-3 text-center text-[11px] font-semibold text-[#533827]/60">
              7 dias de garantia
            </p>
          </article>

          <article className="relative flex flex-col overflow-hidden rounded-3xl border-2 border-[#C86432]/45 bg-[#FAF7F2] p-6 shadow-card">
            <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[#DF8A58]/20 blur-2xl" />

            <div className="relative flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#533827] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-[#FAF7F2]">
                  <Sparkles aria-hidden="true" className="h-3 w-3 text-[#DF8A58]" />
                  Melhor valor · recomendado
                </span>
                <h3 className="mt-3 font-heading text-2xl font-bold text-[#533827]">Pague 9, leve 12</h3>
              </div>
              <BadgeCheck aria-hidden="true" className="h-8 w-8 shrink-0 text-[#4D6840]" />
            </div>

            <p className="relative mt-5 flex flex-wrap items-end gap-x-2">
              <span className="font-heading text-5xl font-bold tracking-tight text-[#533827]">{annualLabel}</span>
              <span className="pb-1.5 text-sm font-semibold text-[#533827]/65">por ano</span>
            </p>
            <p className="relative mt-1 text-xs font-semibold text-[#4D6840]">
              Equivale a {annualMonthlyLabel} por mês
            </p>
            {savings > 0 && (
              <p className="relative mt-1 text-xs font-semibold text-[#934620]">
                Economize {formatBRL(savings)} em relação ao mensal
              </p>
            )}
            <p className="relative mt-1 text-xs text-[#533827]/70">
              Em até 12x no cartão · sem fidelidade
            </p>
            <p className="relative mt-3 rounded-2xl border border-[#C86432]/25 bg-white/70 px-3 py-2 text-xs leading-relaxed text-[#533827]/85">
              <strong className="font-bold">Combo Anual + Tag QR:</strong> pergunte ao Ateliê Nó Pet
              pela tag física com QR Code para o seu plano anual.
            </p>

            <div className="relative mt-6 flex-1" />

            <PlanCta
              href={loggedIn ? "/app" : "/cadastro"}
              primary
              label={loggedIn ? "Abrir meu clube" : "Assinar o anual"}
            />

            <p className="relative mt-3 text-center text-[11px] font-semibold text-[#533827]/60">
              7 dias de garantia
            </p>
          </article>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-3xl border border-[#533827]/10 bg-[#FAF7F2] p-6">
            <h3 className="font-heading text-base font-bold text-[#533827]">Incluído em todos os planos</h3>
            <p className="mt-1 text-xs text-[#533827]/70">Essencial (grátis), Proteção Plus e Família Pet</p>
            <ul className="mt-3 grid gap-2.5">
              {included.map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm text-[#533827]/85">
                  <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#4D6840]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-3xl border border-[#C86432]/25 bg-[#FAF7F2] p-6">
            <h3 className="font-heading text-base font-bold text-[#533827]">A mais nos planos pagos</h3>
            <p className="mt-1 text-xs text-[#533827]/70">Proteção Plus (1 pet) e Família Pet (até 5 pets)</p>
            <ul className="mt-3 grid gap-2.5">
              {paidIncluded.map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm text-[#533827]/85">
                  <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#934620]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mx-auto mt-6 max-w-3xl space-y-3">
          <div className="rounded-2xl border border-[#8C9A76]/30 bg-[#F3F5EE] p-4">
            <p className="flex items-start gap-2 text-xs leading-relaxed text-[#3F4A32]">
              <ShieldCheck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <strong className="font-heading">7 dias de garantia.</strong> Se não fizer sentido para
                você, peça o reembolso integral pelo Mercado Pago ou pelo suporte dentro do prazo do Código de
                Defesa do Consumidor.
              </span>
            </p>
          </div>

          <p className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[#533827]/60">
            <CreditCard aria-hidden="true" className="h-3.5 w-3.5" />
            Pagamento processado em ambiente seguro
          </p>
        </div>
      </div>
    </section>
  );
}

function PlanCta({
  href,
  primary,
  label,
}: {
  href: string;
  primary: boolean;
  label: string;
}) {
  const className = `${
    primary ? "club-button club-button-primary" : "club-button club-button-secondary"
  } mt-6 min-h-13 w-full text-base`;

  return (
    <Link href={href} className={className}>
      {label}
      <ArrowRight aria-hidden="true" className="h-5 w-5" />
    </Link>
  );
}
