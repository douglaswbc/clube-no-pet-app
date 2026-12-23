import type { Metadata } from "next";
import Link from "next/link";
import LegalValue from "@/components/LegalValue";
import { formatCnpj, getLegalSettings, legalValue } from "@/lib/legal";
import { resolveSiteUrl } from "@/lib/site";
import { legalPaths } from "@/lib/terms";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getLegalSettings();
  const siteUrl = resolveSiteUrl(settings);
  const canonical = `${siteUrl}${legalPaths.refund}`;
  const title = "Cancelamento e reembolso | Clube Nó Pet";
  const description = "Como cancelar a assinatura do Clube Nó Pet e solicitar reembolso.";
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: "article",
      locale: "pt_BR",
      url: canonical,
      siteName: "Clube Nó Pet",
      title,
      description,
      images: [{ url: "/icons/icon-512x512.png", width: 512, height: 512, alt: "Clube Nó Pet" }],
    },
  };
}

export default async function RefundPage() {
  const settings = await getLegalSettings();
  return (
    <>
      <h1>Política de Cancelamento e Reembolso</h1>
      <p>
        Esta política vale para as assinaturas do Clube Nó Pet comercializadas pelo Mercado Pago por{" "}
        <LegalValue label="razão social" value={legalValue(settings, "companyName")} />, CNPJ{" "}
        <LegalValue label="CNPJ" value={formatCnpj(legalValue(settings, "cnpj"))} />.
      </p>

      <h2>1. Direito de arrependimento em 7 dias</h2>
      <p>
        Nos termos do art. 49 do Código de Defesa do Consumidor, você pode desistir da compra em até{" "}
        <strong>7 dias corridos</strong> a contar da contratação ou do recebimento do acesso ao aplicativo,
        o que ocorrer por último. Nesse caso, o reembolso é <strong>integral</strong>, incluindo o valor da
        assinatura e eventuais taxas pagas por você.
      </p>
      <p>
        Para exercer esse direito, solicite o reembolso pelo próprio Mercado Pago ou escreva para{" "}
        <LegalValue label="e-mail de suporte" value={legalValue(settings, "supportEmail")} /> informando o e-mail usado na compra. Não é necessário
        justificar o motivo.
      </p>

      <h2>2. Cancelamento da assinatura</h2>
      <ul>
        <li>O cancelamento pode ser feito a qualquer momento no painel do Mercado Pago ou pelo nosso suporte.</li>
        <li>O cancelamento interrompe as próximas cobranças e mantém o acesso até o fim do período já pago.</li>
        <li>Não há multa de cancelamento.</li>
        <li>Depois do fim do período pago, a conta permanece disponível para exportação e exclusão dos dados, mas as áreas de membro ficam bloqueadas até uma nova assinatura.</li>
      </ul>

      <h2>3. Reembolso fora do prazo de arrependimento</h2>
      <p>
        Depois dos 7 dias, não há reembolso proporcional pelos dias já utilizados, tanto no plano mensal
        quanto no plano anual. No anual, o cancelamento interrompe a renovação seguinte e o acesso continua
        até o fim do período já pago, sem devolução das mensalidades já usufruídas.
        Exceções podem ser analisadas em caso de cobrança em duplicidade, falha comprovada do serviço ou
        determinação legal. Solicitações são respondidas em até 5 dias úteis.
      </p>

      <h2>4. Reembolso, chargeback e contestação</h2>
      <p>
        Quando o Mercado Pago registra um reembolso ou chargeback da cobrança vigente, o acesso ao período
        correspondente é revogado automaticamente. Você pode continuar acessando a aba Conta para exportar ou
        excluir seus dados.
      </p>
      <p>
        Se você identificar uma cobrança que não reconhece, entre em contato antes de abrir uma contestação
        no cartão. Isso costuma resolver o problema mais rápido.
      </p>

      <h2>5. Prazos de processamento</h2>
      <ul>
        <li><strong>Mercado Pago:</strong> o prazo de estorno segue o meio de pagamento e as regras da plataforma.</li>
        <li><strong>Cartão de crédito:</strong> o estorno pode aparecer em até duas faturas, conforme o banco emissor.</li>
        <li><strong>Pix ou boleto:</strong> o reembolso é feito por transferência ou pela conta informada, conforme o fluxo do Mercado Pago.</li>
      </ul>

      <h2>6. Suporte</h2>
      <p>
        Dúvidas sobre cobrança, cancelamento ou reembolso: <LegalValue label="e-mail de suporte" value={legalValue(settings, "supportEmail")} />.
        Consulte também os{" "}
        <Link className="font-semibold text-[#934620] underline" href={legalPaths.terms}>
          Termos de Uso
        </Link>{" "}
        e a{" "}
        <Link className="font-semibold text-[#934620] underline" href={legalPaths.privacy}>
          Política de Privacidade
        </Link>
        .
      </p>
    </>
  );
}
