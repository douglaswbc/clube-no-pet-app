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
        "Sim. O RG Pet e a rotina de saúde funcionam para cães e gatos, e as receitas de petiscos indicam para qual espécie cada uma é adequada.",
    },
    {
      question: "Quanto custa e existe fidelidade?",
      answer: `São dois planos: ${monthlyLabel} por mês, sem fidelidade, ou ${annualLabel} por ano — o equivalente a ${annualMonthlyLabel} por mês. Nos dois casos você tem 7 dias de garantia para pedir reembolso integral.`,
    },
    {
      question: "Posso começar no mensal e trocar para o anual depois?",
      answer:
        "Sim. Você assina o anual e cancela o mensal no painel da Hotmart. O valor já pago do mensal não vira desconto, então o melhor momento para trocar é perto da data de renovação. Se preferir, fale com o suporte que indicamos a data certa.",
    },
    {
      question: "Como recebo meu acesso depois da compra?",
      answer:
        "Assim que o pagamento é aprovado, a Hotmart envia o código de acesso para o e-mail usado na compra. Na página de login, escolha “Primeiro acesso”, informe esse e-mail e o código e crie sua senha.",
    },
    {
      question: "Preciso instalar algum aplicativo?",
      answer:
        "Não. O clube funciona direto no navegador. Se quiser, adicione o site à tela inicial do celular para abrir como um aplicativo, sem passar pela loja de apps.",
    },
    {
      question: "Consigo usar no celular e no computador?",
      answer:
        "Sim. É a mesma conta: o que você cadastra no celular aparece no computador, e vice-versa. O layout se adapta à tela.",
    },
    {
      question: "E se eu quiser cancelar?",
      answer:
        "Você pode cancelar a qualquer momento no painel da Hotmart ou falar com o suporte. O cancelamento interrompe as próximas cobranças e mantém o acesso até o fim do período já pago, sem multa.",
    },
    {
      question: "Como funcionam os lembretes?",
      answer:
        "Você cadastra vacinas, consultas e cuidados com a data de próxima dose. O clube envia avisos por e-mail e, se você autorizar, por notificação no navegador ou celular. Os horários seguem o fuso de Brasília.",
    },
    {
      question: "Meus dados ficam seguros?",
      answer:
        "Cada conta acessa apenas os próprios dados. Você pode exportar tudo em CSV ou excluir a conta e os anexos pela aba Conta, conforme a LGPD. Senhas são armazenadas com hash, nunca em texto puro.",
    },
    {
      question: "Vocês têm programa de afiliados?",
      answer:
        "Sim. Criadores de conteúdo, veterinários, adestradores, pet sitters e pet shops podem indicar o clube e receber comissão na primeira cobrança e nas renovações. As regras e o cadastro estão na página do programa de afiliados.",
    },
  ];

  return (
    <section id="duvidas" className="scroll-mt-20 bg-[#FAF7F2]">
      <div className="mx-auto max-w-3xl px-4 py-16 sm:py-20">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#934620]">Dúvidas frequentes</p>
          <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight text-[#533827] sm:text-4xl">
            Antes de assinar, você pergunta.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#533827]/80">
            Se ficar qualquer dúvida, fale com o suporte — respondemos com o maior cuidado.
          </p>
        </div>

        <div className="mt-8 divide-y divide-[#533827]/10 overflow-hidden rounded-2xl border border-[#533827]/10 bg-white shadow-artesanal">
          {faqs.map(({ question, answer }) => (
            <details key={question} className="group px-5">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 font-heading text-[15px] font-bold text-[#533827] [&::-webkit-details-marker]:hidden">
                {question}
                <ChevronDown
                  aria-hidden="true"
                  className="h-5 w-5 shrink-0 text-[#C86432] transition-transform group-open:rotate-180"
                />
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
