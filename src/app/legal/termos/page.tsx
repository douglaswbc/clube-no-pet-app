import type { Metadata } from "next";
import Link from "next/link";
import LegalValue from "@/components/LegalValue";
import { formatCnpj, getLegalSettings, legalValue } from "@/lib/legal";
import { formatBRL, monthlyFromAnnual } from "@/lib/money";
import { buildOffer, resolveSiteUrl } from "@/lib/site";
import { legalPaths, termsVersion } from "@/lib/terms";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getLegalSettings();
  const siteUrl = resolveSiteUrl(settings);
  const canonical = `${siteUrl}${legalPaths.terms}`;
  const title = "Termos de Uso | Clube Nó Pet";
  const description = "Condições de uso e assinatura do aplicativo Clube Nó Pet.";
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

export default async function TermsPage() {
  const settings = await getLegalSettings();
  const offer = buildOffer(settings);
  return (
    <>
      <h1>Termos de Uso do Clube Nó Pet</h1>
      <p>
        <strong>Versão {termsVersion}.</strong> Estes termos regem o uso do aplicativo web Clube Nó Pet
        disponibilizado por <LegalValue label="razão social" value={legalValue(settings, "companyName")} />, CNPJ{" "}
        <LegalValue label="CNPJ" value={formatCnpj(legalValue(settings, "cnpj"))} />, com sede em{" "}
        <LegalValue label="endereço" value={legalValue(settings, "address")} /> (&quot;Clube Nó
        Pet&quot;, &quot;nós&quot;). Ao criar a senha de acesso e marcar a aceitação, você concorda com estes
        termos e com a{" "}
        <Link className="font-semibold text-[#934620] underline" href={legalPaths.privacy}>
          Política de Privacidade
        </Link>
        .
      </p>

      <h2>1. Objeto</h2>
      <p>
        O Clube Nó Pet é uma área exclusiva para tutores de cães e gatos. O aplicativo oferece ficha de
        identificação do pet, identificação por QR Code com registro de acessos e compartilhamento voluntário
        de localização por quem encontra o animal, controle de saúde, lembretes com notificações, guia de
        passeio, receitas e organização dos dados do tutor e dos pets.
      </p>
      <p>
        O acesso é pessoal, individual e intransferível, vinculado ao e-mail usado na compra da assinatura ou
        ao e-mail cadastrado pela nossa equipe.
      </p>

      <h2>2. Cadastro e segurança da conta</h2>
      <ul>
        <li>O primeiro acesso usa um código individual enviado ao e-mail cadastrado e exige a criação de uma senha pessoal.</li>
        <li>Você é responsável por manter a senha em sigilo e por todas as atividades realizadas na sua conta.</li>
        <li>Em caso de suspeita de acesso indevido, use a opção de encerrar as outras sessões e altere a senha imediatamente.</li>
        <li>Os dados informados precisam ser verdadeiros e atualizados, especialmente os contatos usados na identificação do pet.</li>
      </ul>

      <h2>3. Assinatura e pagamento</h2>
      <ul>
        <li>
          A assinatura pode ser <strong>mensal, no valor de {formatBRL(offer.monthlyCents)}</strong>, ou{" "}
          <strong>anual, no valor de {formatBRL(offer.annualCents)}</strong>, equivalente a{" "}
          {formatBRL(monthlyFromAnnual(offer.annualCents), { decimals: 2 })} por mês, conforme o plano
          escolhido no momento da compra e cobrado pela plataforma de pagamentos.
        </li>
        <li>
          O valor cobrado é sempre o da oferta contratada. Assinantes que aderiram a uma oferta anterior
          mantêm a condição vigente na data da adesão.
        </li>
        <li>A renovação é automática. O período de acesso é atualizado a cada pagamento aprovado, até a data da próxima cobrança informada pelo provedor de pagamentos.</li>
        <li>O cancelamento interrompe as próximas renovações e mantém o acesso até o fim do período já pago.</li>
        <li>Reajustes de preço serão comunicados com pelo menos 30 dias de antecedência e valerão a partir da renovação seguinte.</li>
        <li>Pagamentos, recibos, notas e dados do cartão são tratados diretamente pelo Mercado Pago. Não armazenamos dados de cartão.</li>
      </ul>

      <h2>4. Cancelamento e reembolso</h2>
      <p>
        As regras de cancelamento, direito de arrependimento e reembolso estão na{" "}
        <Link className="font-semibold text-[#934620] underline" href={legalPaths.refund}>
          Política de Cancelamento e Reembolso
        </Link>
        .
      </p>

      <h2>5. Uso aceitável</h2>
      <p>Você concorda em não:</p>
      <ul>
        <li>compartilhar o acesso, revender ou ceder a conta a terceiros;</li>
        <li>tentar burlar limites de segurança, autenticação ou cobrança;</li>
        <li>usar o aplicativo para fins ilícitos, ofensivos ou que violem direitos de terceiros;</li>
        <li>publicar, na página do QR Code, dados de terceiros sem autorização.</li>
      </ul>

      <h2>6. Conteúdo informativo e limitações</h2>
      <p>
        As informações de saúde, nutrição e passeio têm caráter educativo e não substituem a avaliação de um
        médico-veterinário. Em caso de emergência, procure atendimento veterinário imediatamente. Os lembretes
        são um apoio à organização e dependem de configuração do dispositivo, permissão de notificações e
        conexão com a internet; não devem ser o único controle de cuidados do pet.
      </p>

      <h2>7. Disponibilidade e alterações</h2>
      <p>
        Trabalhamos para manter o aplicativo disponível, mas podem ocorrer manutenções programadas, falhas de
        terceiros ou indisponibilidades temporárias. Podemos alterar funcionalidades para melhorar o serviço,
        preservando os direitos previstos neste documento e na legislação aplicável.
      </p>

      <h2>8. Propriedade intelectual</h2>
      <p>
        O nome, a identidade visual, os textos e os materiais do Clube Nó Pet pertencem a{" "}
        <LegalValue label="razão social" value={legalValue(settings, "companyName")} />. Os dados cadastrados por você continuam seus, e o uso é
        limitado à prestação do serviço descrito nestes termos.
      </p>

      <h2>9. Privacidade e proteção de dados</h2>
      <p>
        O tratamento de dados pessoais segue a Lei nº 13.709/2018 (LGPD) e está detalhado na{" "}
        <Link className="font-semibold text-[#934620] underline" href={legalPaths.privacy}>
          Política de Privacidade
        </Link>
        . Você pode exportar e excluir seus dados pela aba Conta. A localização compartilhada por um visitante
        na página pública é usada apenas para auxiliar a recuperação do pet, fica visível somente para os
        tutores autorizados e pode ser excluída na aba <strong>Localizações</strong>.
      </p>

      <h2>10. Legislação e foro</h2>
      <p>
        Estes termos são regidos pelas leis brasileiras, incluindo o Código de Defesa do Consumidor. Fica
        eleito o foro de <LegalValue label="cidade/UF" value={legalValue(settings, "jurisdiction")} />, sem prejuízo do direito do consumidor de
        acionar o foro do seu domicílio.
      </p>

      <h2>11. Contato</h2>
      <p>
        Dúvidas sobre estes termos: <LegalValue label="e-mail de suporte" value={legalValue(settings, "supportEmail")} />. Para assuntos de
        privacidade e dados pessoais: <LegalValue label="e-mail do encarregado" value={legalValue(settings, "dpoEmail")} />.
      </p>
    </>
  );
}
