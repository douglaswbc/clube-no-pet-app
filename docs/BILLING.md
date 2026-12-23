# Cobrança e planos da versão 2

Assinaturas e eventos ficam em `BillingSubscription` e `BillingEvent`. A área **Admin → Gerenciar planos e ofertas** edita as regras do catálogo. Cada edição de preço gera uma versão e preserva a versão anterior para reconhecer renovações de ofertas antigas. A edição no Clube tem efeito apenas sobre o catálogo interno.

## Mercado Pago

A cobrança usa **Assinaturas** do Mercado Pago (`preapproval`). As credenciais são configuradas exclusivamente em **Admin → Integrações** e ficam cifradas em `IntegrationCredential` (AES-256-GCM derivado de `ADMIN_SESSION_SECRET`). O fallback por variáveis de ambiente existe apenas para instalações antigas e não deve ser usado em novas instalações. Nunca grave o Access Token ou o secret de Webhooks em texto puro.

1. Em **Admin → Integrações → Mercado Pago**, preencha `Access Token`, `Public Key`, `Secret de Webhooks` e habilite a integração.
2. Cadastre a URL `https://SEU-DOMINIO/api/webhooks/mercadopago` no painel do Mercado Pago para os tópicos de Assinaturas e Pagamentos (`subscription_preapproval`, `subscription_authorized_payment`, `payment`).
3. O checkout (`POST /api/billing/checkout`) cria uma `BillingIntent` e uma assinatura com `external_reference` igual ao id da intenção. A intenção guarda plano, período e código de indicação.
4. A notificação é validada pelo secret de Webhooks (`x-signature` + `x-request-id`; manifesto `id:[data.id];request-id:[x-request-id];ts:[ts];`) e o recurso é reconsultado na API antes de liberar acesso.

O período de acesso segue a próxima cobrança do `preapproval`. `paused` equivale a atraso, `cancelled` mantém o período já pago e reembolso/chargeback revoga o período.

## Preparação e teste

1. Em uma cópia isolada, faça backup e execute `npm run db:migrate -- 20261211_freemium_offers` depois da migração da Fase 1.
2. Execute `npm run db:seed-plans` para inicializar o catálogo. Preencha o checkout HTTPS de cada periodicidade comercial em **Admin → Planos e permissões** ou em **Admin → Documentos legais e oferta**.
3. Reenvie um evento de teste do Mercado Pago. Confira o vínculo, o plano, o período pago e o histórico no Clube. Valide também o titular com e-mail confirmado e o painel de compras.
4. Com o Resend configurado em **Admin → Integrações**, use `FREEMIUM_PREVIEW_ENABLED=true` para validar o cadastro, a consulta do plano e a comparação. A área do tutor só exibe checkout HTTPS de oferta mapeada. O gerenciamento da assinatura abre o portal do Mercado Pago.

O período de acesso segue a próxima cobrança confirmada em um evento de pagamento. Cancelar mantém o período pago, e reembolso ou chargeback da cobrança vigente revoga o acesso premium. Uma conta freemium volta ao Essencial e mantém os pets, QR Codes, anexos e demais registros. O vínculo e a regra de acesso das contas legadas seguem a política anterior.

## Indicação entre tutores

- Cada tutor tem um `ReferralCode` (formato `NP-XXXXXX`), visível em **Conta**.
- O código pode ser informado no checkout (`referralCode`). Após o pagamento aprovado, indicador e indicado recebem 30 dias do plano comprado via `PlanGrant`.
- Um indicado só pode ser indicado uma vez; autoindicação é recusada.
- Reembolso/chargeback revoga as concessões e marca a indicação como `reversed`.
- Os registros de indicação entram na política de privacidade e no export do titular.

## Conciliação e reprocessamento

Use a exportação em **Admin → Assinaturas** e o relatório de assinaturas do Mercado Pago para comparar status, vínculo e vencimento. O histórico mostrado ao tutor registra os eventos associados automaticamente. Quando o webhook informa o preço da oferta em BRL, a área do tutor mostra a diferença entre o valor registrado e o preço atual do catálogo, se houver.

Para um evento ausente ou rejeitado, confira a assinatura, a versão do webhook e os logs da aplicação. Corrija a configuração e reenvie a notificação original pelo painel do Mercado Pago. A assinatura e o registro do evento são gravados na mesma transação, e eventos já registrados retornam `duplicate`. Para compras com e-mail diferente do cadastro, use o ajuste de vínculo existente em **Admin → Assinaturas** após conferir a titularidade. O Clube não altera vencimento, preço ou status no Mercado Pago pela interface administrativa.

O ensaio local usa uma base sintética. A validação com assinaturas e notificações reais depende da configuração e do ambiente de teste do provedor.

[Documentação de Assinaturas do Mercado Pago](https://www.mercadopago.com.br/developers/pt/docs/subscriptions/landing) · [Webhooks](https://www.mercadopago.com.br/developers/pt/docs/your-integrations/notifications/webhooks)
