import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Coins,
  Handshake,
  Megaphone,
  PawPrint,
  Share2,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { getLegalSettings, legalValue } from "@/lib/legal";
import { formatBRL } from "@/lib/money";
import { buildOffer, isExternalUrl, resolveSiteUrl } from "@/lib/site";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { effectivePriceCents, getPublicPlans } from "@/lib/plans";
import { getReferralSummary } from "@/lib/referral";
import { getLinkedReferral } from "@/lib/referral-link";
import AffiliateArea, { type AffiliateAreaData } from "@/components/AffiliateArea";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getLegalSettings();
  const siteUrl = resolveSiteUrl(settings);

  return {
    title: "Programa de afiliados — Clube Nó Pet",
    description:
      "Indique o Clube Nó Pet para tutores de cães e gatos e receba comissão na primeira cobrança aprovada de cada indicado. Materiais prontos e aprovação em até 48 horas.",
    alternates: { canonical: `${siteUrl}/afiliados` },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      url: `${siteUrl}/afiliados`,
      siteName: "Clube Nó Pet",
      title: "Programa de afiliados — Clube Nó Pet",
      description:
        "Comissão recorrente para quem fala com tutores de cães e gatos. Indique o clube e ganhe em cada renovação.",
      images: [{ url: "/icons/icon-512x512.png", width: 512, height: 512, alt: "Clube Nó Pet" }],
    },
  };
}

const benefits = [
  {
    icon: Coins,
    title: "Comissão na primeira cobrança",
    text: "Na primeira cobrança aprovada de cada indicado válido, a comissão entra como crédito do programa para repasse.",
  },
  {
    icon: Share2,
    title: "Link e QR próprios",
    text: "Seu link de cadastro fica vinculado à sua conta: quem se cadastra por ele já fica atribuído a você.",
  },
  {
    icon: Megaphone,
    title: "Material pronto",
    text: "Vídeos verticais, imagens e copies testadas. Você não precisa criar site nem página de vendas.",
  },
  {
    icon: Handshake,
    title: "Aprovação em até 48h",
    text: "Análise humana do seu perfil e onboarding de 30 minutos com o time do clube.",
  },
];

const rules = [
  "Não fazer anúncio de busca com o nome “Clube Nó Pet” (brand bidding).",
  "Não prometer cura, diagnóstico ou resultado clínico: o clube organiza a rotina e não substitui o veterinário.",
  "Não alterar preço, desconto ou prazo de garantia na divulgação.",
  "Identificar o conteúdo como publicidade (#publi), conforme as regras do CONAR.",
  "Não usar dados de clientes e respeitar a LGPD.",
  "Não se passar pelo Ateliê Nó Pet nem usar a marca de forma que confunda o consumidor.",
];

export default async function AfiliadosPage() {
  const settings = await getLegalSettings();
  const offer = buildOffer(settings);
  const supportEmail = legalValue(settings, "supportEmail");

  const catalogPlans = process.env.FREEMIUM_PREVIEW_ENABLED === "true" ? await getPublicPlans() : [];
  const plusPlan = catalogPlans.find((plan) => plan.slug === "protecao-plus");
  const monthlyCents = plusPlan?.prices.find((price) => price.interval === "month")
    ? effectivePriceCents(plusPlan.prices.find((price) => price.interval === "month")!)
    : offer.monthlyCents;
  const annualCents = plusPlan?.prices.find((price) => price.interval === "year")
    ? effectivePriceCents(plusPlan.prices.find((price) => price.interval === "year")!)
    : offer.annualCents;

  const monthlyPrice = formatBRL(monthlyCents, { decimals: 2 });
  const annualPrice = formatBRL(annualCents, { decimals: 2 });
  const firstCommission = Math.round((monthlyCents * offer.firstPercent) / 100);
  const annualCommission = Math.round((annualCents * offer.annualPercent) / 100);

  const tenSubscribersFirst = firstCommission * 10;

  const user = await getSessionUser({ allowRestricted: true });
  let affiliateArea: AffiliateAreaData | null = null;
  if (user) {
    const linked = await getLinkedReferral(user.id);
    const partner = await prisma.partner.findUnique({
      where: { ownerUserId: user.id },
      select: { id: true, name: true, referralCode: true },
    });
    if (partner) {
      const [leadRows, commissionRows] = await Promise.all([
        prisma.acquisitionLead.findMany({ where: { partnerId: partner.id }, select: { userId: true } }),
        prisma.partnerCommission.groupBy({ by: ["status"], where: { partnerId: partner.id }, _sum: { amountCents: true } }),
      ]);
      const leadUserIds = [...new Set(leadRows.map((row) => row.userId).filter((id): id is string => Boolean(id)))];
      const leadUsers = leadUserIds.length
        ? await prisma.user.findMany({ where: { id: { in: leadUserIds } }, select: { email: true } })
        : [];
      const subscriptions = leadUsers.length
        ? await prisma.billingSubscription.count({
            where: { email: { in: leadUsers.map((row) => row.email.toLowerCase()) }, status: "active", paidUntil: { gte: new Date() } },
          })
        : 0;
      const pendingCents = commissionRows.find((row) => row.status === "pending")?._sum.amountCents ?? 0;
      const paidCents = commissionRows.find((row) => row.status === "paid")?._sum.amountCents ?? 0;
      affiliateArea = {
        kind: "partner",
        partnerName: partner.name,
        code: partner.referralCode,
        sharePath: `/cadastro?ref=${encodeURIComponent(partner.referralCode)}`,
        linkedCode: linked?.code ?? partner.referralCode,
        linkedKind: linked?.kind ?? "partner",
        metrics: [
          { label: "Cadastros atribuídos", value: String(leadRows.length) },
          { label: "Assinaturas ativas", value: String(subscriptions) },
          { label: "Comissões pendentes", value: formatBRL(pendingCents, { decimals: 2 }) },
          { label: "Comissões pagas", value: formatBRL(paidCents, { decimals: 2 }) },
        ],
      };
    } else {
      const summary = await getReferralSummary(user.id);
      affiliateArea = {
        kind: "tutor",
        code: summary.code,
        sharePath: summary.sharePath,
        linkedCode: linked?.code ?? null,
        linkedKind: linked?.kind ?? null,
        metrics: [
          { label: "Indicações recompensadas", value: String(summary.rewarded) },
          { label: "Aguardando pagamento", value: String(summary.pending) },
        ],
      };
    }
  }

  const applyHref = offer.affiliateUrl
    || (supportEmail
      ? `mailto:${supportEmail}?subject=${encodeURIComponent("Quero ser afiliado do Clube Nó Pet")}`
      : "");

  return (
    <div className="min-h-screen bg-[#FAF7F2]">
      <header className="border-b border-[#533827]/10 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <Link href="/" className="inline-flex min-h-11 items-center gap-2 font-heading text-lg font-bold text-[#533827]">
            <PawPrint aria-hidden="true" className="h-5 w-5 text-[#C86432]" />
            Clube Nó Pet
          </Link>
          <Link href="/" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#934620] underline">
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Voltar ao site
          </Link>
        </div>
      </header>

      <main>
        {affiliateArea && <AffiliateArea data={affiliateArea} />}

        <section className="relative overflow-hidden">
          <div aria-hidden="true" className="pointer-events-none absolute -left-24 top-8 h-72 w-72 rounded-full bg-[#DF8A58]/15 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-[#8C9A76]/20 blur-3xl" />

          <div className="relative mx-auto max-w-5xl px-4 pb-12 pt-12 sm:pt-16">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8C9A76]/30 bg-[#8C9A76]/15 px-3 py-1.5 text-xs font-bold text-[#4D6840]">
              <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
              Programa de afiliados
            </span>

            <h1 className="mt-5 max-w-3xl font-heading text-4xl font-bold leading-[1.1] tracking-tight text-[#533827] sm:text-5xl">
              Indique o clube.
              <span className="mt-1 block text-[#9D4825]">Ganhe todo mês.</span>
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#533827]/85 sm:text-lg">
              O Clube Nó Pet é a assinatura que organiza o cuidado do pet: RG Oficial com QR Code,
              carteira de vacinação, lembretes de saúde e conteúdo do Ateliê Nó Pet. Se você fala com
              tutores de cães e gatos, pode transformar essa audiência em receita recorrente.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              {applyHref ? (
                isExternalUrl(applyHref) ? (
                  <a
                    href={applyHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="club-button club-button-primary min-h-13 px-6 text-base shadow-card"
                  >
                    Quero ser afiliado
                    <ArrowRight aria-hidden="true" className="h-5 w-5" />
                  </a>
                ) : (
                  <a href={applyHref} className="club-button club-button-primary min-h-13 px-6 text-base shadow-card">
                    Falar com o suporte
                    <ArrowRight aria-hidden="true" className="h-5 w-5" />
                  </a>
                )
              ) : (
                <span className="rounded-xl bg-[#8C9A76]/15 px-4 py-2 text-sm font-semibold text-[#3F4A32]">
                  Inscrições abrindo em breve.
                </span>
              )}
              <Link href="/" className="club-button club-button-secondary min-h-13 px-5 text-base">
                Conhecer o clube
              </Link>
            </div>
          </div>
        </section>

        <section aria-labelledby="ganhos-titulo" className="border-y border-[#533827]/10 bg-white">
          <div className="mx-auto max-w-5xl px-4 py-16 sm:py-20">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#934620]">Quanto você ganha</p>
              <h2 id="ganhos-titulo" className="mt-2 font-heading text-3xl font-bold tracking-tight text-[#533827] sm:text-4xl">
                Comissão na entrada e nas renovações.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#533827]/80">
                Valores calculados sobre o preço do plano. O repasse segue as regras do programa de
                afiliados e o calendário definido por ele.
              </p>
            </div>

            <div className="mt-9 grid gap-5 md:grid-cols-2">
              <article className="rounded-3xl border border-[#533827]/15 bg-[#FAF7F2] p-6">
                <h3 className="font-heading text-xl font-bold text-[#533827]">Plano mensal</h3>
                <p className="mt-1 text-sm text-[#533827]/70">{monthlyPrice} por mês, sem fidelidade</p>

                <dl className="mt-5 space-y-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-sm text-[#533827]/80">
                      1ª cobrança aprovada <span className="font-semibold text-[#4D6840]">({offer.firstPercent}%)</span>
                    </dt>
                    <dd className="font-heading text-2xl font-bold text-[#533827]">
                      {formatBRL(firstCommission, { decimals: 2 })}
                    </dd>
                  </div>
                </dl>

                <p className="mt-5 rounded-xl bg-white p-3 text-xs leading-relaxed text-[#533827]/75">
                  Exemplo: 10 assinantes indicados geram{" "}
                  <strong>{formatBRL(tenSubscribersFirst, { decimals: 2 })}</strong> em créditos de
                  comissão na primeira cobrança aprovada de cada um, sujeitos à adimplência.
                </p>
              </article>

              <article className="rounded-3xl border-2 border-[#C86432]/45 bg-[#FAF7F2] p-6 shadow-card">
                <h3 className="font-heading text-xl font-bold text-[#533827]">Plano anual</h3>
                <p className="mt-1 text-sm text-[#533827]/70">{annualPrice} por ano, cobrança única</p>

                <dl className="mt-5 space-y-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-sm text-[#533827]/80">
                      Comissão única <span className="font-semibold text-[#4D6840]">({offer.annualPercent}%)</span>
                    </dt>
                    <dd className="font-heading text-2xl font-bold text-[#533827]">
                      {formatBRL(annualCommission, { decimals: 2 })}
                    </dd>
                  </div>
                </dl>

                <p className="mt-5 rounded-xl bg-white p-3 text-xs leading-relaxed text-[#533827]/75">
                  Ticket maior e cliente com 12 meses de acesso. Um bom argumento para quem prefere
                  receber mais por venda, mesmo sem recorrência.
                </p>
              </article>
            </div>

            <p className="mx-auto mt-6 max-w-2xl text-center text-[11px] leading-relaxed text-[#533827]/60">
              Exemplo hipotético, apenas para ilustrar o modelo de comissão. Não é promessa de renda.
              A comissão depende de vendas aprovadas, adimplência e da configuração do programa de
              afiliados.
            </p>
          </div>
        </section>

        <section aria-labelledby="beneficios-titulo" className="bg-[#FAF7F2]">
          <div className="mx-auto max-w-5xl px-4 py-16 sm:py-20">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#934620]">Por que vale a pena</p>
              <h2 id="beneficios-titulo" className="mt-2 font-heading text-3xl font-bold tracking-tight text-[#533827] sm:text-4xl">
                Feito para quem já fala com tutores.
              </h2>
            </div>

            <ul className="mt-9 grid gap-4 sm:grid-cols-2">
              {benefits.map(({ icon: Icon, title, text }) => (
                <li key={title} className="rounded-2xl border border-[#533827]/10 bg-white p-5 shadow-artesanal">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F8ECE3] text-[#934620]">
                    <Icon aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <h3 className="mt-3 font-heading text-base font-bold text-[#533827]">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#533827]/75">{text}</p>
                </li>
              ))}
            </ul>

            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-[#8C9A76]/30 bg-[#F3F5EE] p-5">
              <Users aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-[#4D6840]" />
              <p className="text-sm leading-relaxed text-[#3F4A32]">
                <strong className="font-heading">Para quem é:</strong> criadores de conteúdo de pet,
                veterinários, adestradores, pet sitters, banho e tosa e pet shops. Não é preciso ter
                milhões de seguidores — é preciso falar com tutores de verdade.
              </p>
            </div>
          </div>
        </section>

        <section aria-labelledby="regras-titulo" className="border-y border-[#533827]/10 bg-white">
          <div className="mx-auto grid max-w-5xl gap-8 px-4 py-16 sm:py-20 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#934620]">Regras claras</p>
              <h2 id="regras-titulo" className="mt-2 font-heading text-3xl font-bold tracking-tight text-[#533827] sm:text-4xl">
                Divulgação honesta, marca protegida.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#533827]/80">
                O programa funciona melhor quando o afiliado recomenda de verdade. Estas regras valem
                para todos e protegem você, o cliente e o Ateliê Nó Pet.
              </p>
              <div className="mt-5 flex items-start gap-2 rounded-xl border border-[#8C9A76]/30 bg-[#F3F5EE] p-4 text-sm text-[#3F4A32]">
                <ShieldCheck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Aprovação em até 48 horas úteis. Afiliados aprovados recebem o link, o cupom e o kit
                  de materiais.
                </span>
              </div>
            </div>

            <ul className="space-y-3">
              {rules.map((rule) => (
                <li key={rule} className="flex items-start gap-2 rounded-xl border border-[#533827]/10 bg-[#FAF7F2] p-3 text-sm text-[#533827]/85">
                  <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#4D6840]" />
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="bg-[#533827]">
          <div className="mx-auto max-w-5xl px-4 py-16 text-center sm:py-20">
            <h2 className="mx-auto max-w-2xl font-heading text-3xl font-bold tracking-tight text-[#FAF7F2] sm:text-4xl">
              Vamos crescer junto com quem cuida.
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#FAF7F2]/80 sm:text-base">
              Envie o @ do seu perfil e o canal principal que pretende usar. Respondemos em até 48
              horas úteis.
            </p>

            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              {applyHref ? (
                isExternalUrl(applyHref) ? (
                  <a
                    href={applyHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="club-button min-h-13 bg-[#FAF7F2] px-6 text-base text-[#533827] hover:bg-white"
                  >
                    Quero ser afiliado
                    <ArrowRight aria-hidden="true" className="h-5 w-5" />
                  </a>
                ) : (
                  <a href={applyHref} className="club-button min-h-13 bg-[#FAF7F2] px-6 text-base text-[#533827] hover:bg-white">
                    Falar com o suporte
                    <ArrowRight aria-hidden="true" className="h-5 w-5" />
                  </a>
                )
              ) : (
                <span className="rounded-xl bg-[#FAF7F2]/10 px-4 py-2 text-sm font-semibold text-[#FAF7F2]">
                  Inscrições abrindo em breve.
                </span>
              )}
              <Link
                href="/"
                className="inline-flex min-h-11 items-center text-sm font-bold text-[#FAF7F2] underline decoration-[#DF8A58] decoration-2 underline-offset-4"
              >
                Conhecer o clube
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#533827]/10 bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-5 text-[11px] text-[#533827]/65 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Clube Nó Pet. Todos os direitos reservados.</p>
          <p>Comissões processadas e pagas pelo programa de afiliados.</p>
        </div>
      </footer>
    </div>
  );
}
