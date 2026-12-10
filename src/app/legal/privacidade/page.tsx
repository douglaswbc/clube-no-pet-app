import type { Metadata } from "next";
import Link from "next/link";
import LegalValue from "@/components/LegalValue";
import { formatCnpj, getLegalSettings, legalValue } from "@/lib/legal";
import { legalPaths, termsVersion } from "@/lib/terms";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Política de Privacidade | Clube Nó Pet",
  description: "Como o Clube Nó Pet coleta, usa, armazena e exclui dados pessoais, conforme a LGPD.",
};

export default async function PrivacyPage() {
  const settings = await getLegalSettings();
  return (
    <>
      <h1>Política de Privacidade</h1>
      <p>
        <strong>Versão {termsVersion}.</strong> Esta política explica como{" "}
        <LegalValue label="razão social" value={legalValue(settings, "companyName")} />, CNPJ{" "}
        <LegalValue label="CNPJ" value={formatCnpj(legalValue(settings, "cnpj"))} />, trata os dados
        pessoais informados no Clube Nó Pet, conforme a Lei nº 13.709/2018 (LGPD).
      </p>

      <h2>1. Quem é o controlador</h2>
      <p>
        O controlador dos dados é <LegalValue label="razão social" value={legalValue(settings, "companyName")} />, com sede em{" "}
        <LegalValue label="endereço" value={legalValue(settings, "address")} />. O encarregado pelo tratamento de dados (DPO) pode ser
        contatado em <LegalValue label="e-mail do encarregado" value={legalValue(settings, "dpoEmail")} />.
      </p>

      <h2>2. Quais dados tratamos</h2>
      <ul>
        <li>
          <strong>Cadastro:</strong> nome, e-mail, senha (armazenada apenas como hash), código de acesso,
          data de aceite dos termos e versão aceita.
        </li>
        <li>
          <strong>Pets:</strong> nome, espécie, raça, data de nascimento, peso, foto, observações, endereço
          residencial opcional, contatos de emergência e tutores adicionais (nome, telefone, e-mail e papel).
        </li>
        <li>
          <strong>Saúde do pet:</strong> lembretes, vacinas, pesos, ficha de emergência e anexos enviados por
          você, como carteiras de vacinação em PDF ou imagem.
        </li>
        <li>
          <strong>Assinatura:</strong> e-mail da compra, status, período pago e identificadores da assinatura
          e do pagamento recebidos da Hotmart. Não recebemos nem armazenamos o número do cartão.
        </li>
        <li>
          <strong>Uso e segurança:</strong> sessões ativas, endereço IP, agente do navegador, registros de
          acesso e ações administrativas.
        </li>
        <li>
          <strong>Notificações:</strong> endpoint e chaves públicas do dispositivo inscrito para Web Push.
        </li>
        <li>
          <strong>Acessos e localizações do QR Code:</strong> data e horário da abertura da página pública,
          origem quando identificável, coordenadas e precisão compartilhadas voluntariamente pelo visitante
          ou o ponto de referência informado. Não coletamos nome, telefone, e-mail, endereço IP persistente
          ou identificador do dispositivo de quem encontra o pet, e não fazemos rastreamento contínuo.
        </li>
      </ul>
      <p>
        Não solicitamos dados sensíveis de saúde do tutor. As informações de saúde do pet são fornecidas por
        você e devem ser limitadas ao necessário para o cuidado do animal.
      </p>

      <h2>3. Para que usamos os dados e com qual base legal</h2>
      <ul>
        <li><strong>Executar o contrato:</strong> criar a conta, liberar o acesso, manter o RG do pet, enviar lembretes e processar a assinatura.</li>
        <li><strong>Cumprir obrigações legais:</strong> registros fiscais, contábeis e de segurança da informação.</li>
        <li><strong>Legítimo interesse:</strong> prevenir fraude, abuso e acessos indevidos, além de manter a segurança do aplicativo.</li>
        <li><strong>Consentimento:</strong> notificações push, publicação opcional de contatos e endereço na página pública do QR Code e compartilhamento voluntário da localização atual por quem encontra o pet. Você pode revogar a qualquer momento.</li>
        <li><strong>Exercício regular de direitos:</strong> defesa em processos administrativos ou judiciais.</li>
      </ul>

      <h2>4. Com quem compartilhamos</h2>
      <ul>
        <li><strong>Hotmart:</strong> processamento de pagamentos, assinaturas, reembolsos e emissão de documentos.</li>
        <li><strong>Resend:</strong> envio dos e-mails de código de acesso e recuperação de senha.</li>
        <li><strong>Provedor de hospedagem:</strong> armazenamento do banco de dados, arquivos e logs do aplicativo.</li>
        <li><strong>Serviços de Web Push:</strong> entrega das notificações pelos navegadores e sistemas operacionais (Google, Mozilla, Apple e outros).</li>
        <li><strong>Autoridades:</strong> quando houver obrigação legal ou ordem judicial.</li>
      </ul>
      <p>
        Alguns desses fornecedores podem tratar dados fora do Brasil. Nesses casos, exigimos cláusulas
        contratuais e salvaguardas compatíveis com a LGPD.
      </p>

      <h2>5. Página pública do QR Code</h2>
      <p>
        Quando você ativa a identificação por QR Code, uma página pública é criada com um endereço difícil de
        adivinhar e bloqueada para mecanismos de busca. Ela mostra apenas o que você autorizar: nome do pet,
        dados de saúde essenciais, nome e telefone dos tutores marcados para compartilhar e, se você permitir,
        o endereço. Você pode desativar o QR Code a qualquer momento, e o link anterior deixa de funcionar.
      </p>
      <p>
        A página também permite que quem encontrou o pet compartilhe voluntariamente a localização atual do
        celular, sempre após uma ação explícita e da autorização do navegador. As coordenadas, a precisão e o
        horário ficam visíveis apenas para os tutores autenticados daquele pet e nunca são publicados na página
        pública. O visitante pode informar um ponto de referência em vez de coordenadas; não pedimos nome,
        telefone ou e-mail a ele. A localização compartilhada não é rastreamento contínuo e pode ser excluída
        pelo tutor na aba <strong>Localizações</strong>.
      </p>

      <h2>6. Por quanto tempo guardamos</h2>
      <ul>
        <li>Dados da conta e dos pets: enquanto a conta existir.</li>
        <li>Anexos de vacinas: enquanto o registro correspondente existir.</li>
        <li>Códigos de acesso: até o uso, a expiração ou a substituição.</li>
        <li>Sessões: até a expiração, o encerramento ou a revogação.</li>
        <li>Auditoria administrativa: até 180 dias, salvo necessidade de investigação.</li>
        <li>Eventos de cobrança: até 5 anos, para cumprir obrigações fiscais e defender direitos.</li>
        <li>Acessos e localizações do QR Code: até 365 dias, removidos antes desse prazo quando o pet ou o registro é excluído.</li>
        <li>Backups: até 14 dias, com substituição automática.</li>
      </ul>

      <h2>7. Seus direitos</h2>
      <p>Você pode, a qualquer momento:</p>
      <ul>
        <li>confirmar a existência de tratamento e acessar seus dados;</li>
        <li>corrigir dados incompletos ou desatualizados;</li>
        <li>exportar uma cópia dos dados em JSON pela aba Conta;</li>
        <li>excluir a conta e os dados pessoais associados;</li>
        <li>revogar o consentimento de notificações e da página pública do QR Code;</li>
        <li>solicitar informações sobre compartilhamento e sobre a possibilidade de não consentir.</li>
      </ul>
      <p>
        Para exercer um direito que não esteja disponível no aplicativo, escreva para{" "}
        <LegalValue label="e-mail do encarregado" value={legalValue(settings, "dpoEmail")} />. Responderemos nos prazos da LGPD. Podemos pedir
        confirmação de identidade para proteger a conta.
      </p>

      <h2>8. Segurança</h2>
      <p>
        Usamos conexão HTTPS, senhas com hash e salt, sessões revogáveis, limitação de tentativas de acesso,
        controle de permissões, auditoria de ações administrativas e backups periódicos. Nenhum sistema é
        totalmente imune a incidentes; caso ocorra um incidente relevante, comunicaremos os titulares e a
        ANPD conforme a lei.
      </p>

      <h2>9. Cookies e tecnologias semelhantes</h2>
      <p>
        Usamos apenas cookies essenciais de sessão. Não usamos cookies de publicidade nem rastreadores de
        terceiros. O service worker guarda arquivos estáticos para o funcionamento offline e não armazena
        dados pessoais em cache. A página pública usa um armazenamento de sessão efêmero, sem dados pessoais,
        apenas para evitar registros duplicados da mesma abertura.
      </p>

      <h2>10. Alterações desta política</h2>
      <p>
        Podemos atualizar esta política para refletir mudanças no serviço ou na legislação. A versão vigente
        fica sempre disponível nesta página, e mudanças relevantes serão comunicadas no aplicativo ou por
        e-mail.
      </p>

      <h2>11. Contato</h2>
      <p>
        Privacidade e dados pessoais: <LegalValue label="e-mail do encarregado" value={legalValue(settings, "dpoEmail")} />. Suporte geral:{" "}
        <LegalValue label="e-mail de suporte" value={legalValue(settings, "supportEmail")} />. Consulte também os{" "}
        <Link className="font-semibold text-[#934620] underline" href={legalPaths.terms}>
          Termos de Uso
        </Link>
        .
      </p>
    </>
  );
}
