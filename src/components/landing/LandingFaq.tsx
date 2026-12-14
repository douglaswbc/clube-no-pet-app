import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { formatBRL, monthlyFromAnnual } from "@/lib/money";
import type { Offer } from "@/lib/site";

export default function LandingFaq({ offer }: { offer: Offer }) {
  const monthlyLabel = formatBRL(offer.monthlyCents);
  const annualLabel = formatBRL(offer.annualCents);
  const annualMonthlyLabel = formatBRL(monthlyFromAnnual(offer.annualCents), { decimals: 2 });

  const faqs = [
    {
      question: "O Clube Nó Pet é para cães e gatos?",
      answer:
        "Sim. A Identidade Digital Pet e a rotina de saúde funcionam para cães e gatos, e as receitas de petiscos indicam para qual espécie cada uma é adequada.",
    },
    {
      question: "Como funciona o alerta de localização?",
      answer:
        "A localização não é rastreamento em tempo real. Quando alguém acessa a identificação do pet, a página pede permissão para compartilhar a localização. Só após essa ação explícita o Clube registra o avistamento e pode avisar o tutor.",
    },
    {
      question: "A localização é automática ou por GPS?",
      answer:
        "Não. Não há rastreamento contínuo nem GPS em tempo real. O compartilhamento depende de alguém acessar a identificação e autorizar a localização no próprio aparelho.",
    },
    {
      question: "Isso é um documento oficial do governo?",
      answer:
        "Não. A Identidade Digital Pet é um recurso prático do Clube Nó Pet para organização e contato. Não é identificação oficial governamental.",
    },
    {
      question: "Quanto custa e existe fidelidade?",
      answer: `São dois planos: ${monthlyLabel} por mês, sem fidelidade, ou ${annualLabel} por ano (equivalente a ${annualMonthlyLabel} por mês). Nos dois casos você tem 7 dias de garantia para pedir reembolso integral.`,
    },
    {
      question: "Preciso instalar algum aplicativo?",
      answer:
        "Não. O clube funciona direto no navegador. Se quiser, adicione o site à tela inicial do celular para abrir como um aplicativo.",
    },
    {
      question: "Meus dados ficam sob controle?",
      answer:
        "Você escolhe quais contatos aparecem na página pública. Coordenadas de localização não aparecem na página pública. Você pode exportar ou excluir seus dados na aba Conta.",
    },
  ];

  return (
    <section id="duvidas" className="scroll-mt-20 bg-[#FAF7F2]">
      <div className="mx-auto max-w-3xl px-4 py-16 sm:py-20">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#934620]">Dúvidas frequentes</p>
          <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight text-[#533827] sm:text-4xl">Antes de cadastrar, você pergunta.</h2>
          <p className="mt-3 text-sm leading-relaxed text-[#533827]/80">Se ficar qualquer dúvida, fale com o suporte.</p>
        </div>
        <div className="mt-8 divide-y divide-[#533827]/10 overflow-hidden rounded-2xl border border-[#533827]/10 bg-white shadow-artesanal">
          {faqs.map(({ question, answer }) => (
            <details key={question} className="group px-5">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 font-heading text-[15px] font-bold text-[#533827] [&::-webkit-details-marker]:hidden">
                {question}
                <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-[#C86432] transition-transform group-open:rotate-180" />
              </summary>
              <p className="pb-4 text-sm leading-relaxed text-[#533827]/80">{answer}</p>
            </details>
          ))}
        </div>
        <p className="mt-6 text-center text-xs text-[#533827]/70">
          Também vale conferir os{" "}
          <Link href="/legal/termos" className="font-semibold text-[#934620] underline">Termos de Uso</Link>, a{" "}
          <Link href="/legal/privacidade" className="font-semibold text-[#934620] underline">Política de Privacidade</Link>{" "}
          e a{" "}
          <Link href="/legal/reembolso" className="font-semibold text-[#934620] underline">política de cancelamento</Link>.
        </p>
      </div>
    </section>
  );
}
