# Cobrança e planos da versão 2

Assinaturas e eventos continuam em `BillingSubscription` e `BillingEvent`. A área **Admin → Gerenciar planos e ofertas** edita as regras do catálogo. Cada edição de preço gera uma versão e preserva a versão anterior para reconhecer renovações de ofertas antigas. A edição no Clube tem efeito apenas sobre o catálogo interno.

## Preparação e teste

1. Em uma cópia isolada, faça backup e execute `npm run db:migrate -- 20261211_freemium_offers` depois da migração da Fase 1.
2. Execute `npm run db:seed-plans` para inicializar o catálogo. Preencha o produto, o código de oferta e o checkout HTTPS para cada periodicidade comercial. Use o mesmo código de oferta em versões sucessivas apenas se corresponder ao mesmo plano e período.
3. Configure o webhook 2.0 da Hotmart, usando o Hottok do servidor e incluindo compra aprovada, reembolso, chargeback, atraso, expiração da cobrança e cancelamento. `HOTMART_PRODUCT_ID` continua identificando o produto legado. Um produto novo passa a ser aceito quando possui oferta cadastrada.
4. Reenvie um evento de teste do provedor. Confira o vínculo, o plano, o período pago e o histórico no Clube. Valide também o titular com e-mail confirmado e o painel de compras.
5. Em um ambiente com Resend de teste, use `FREEMIUM_PREVIEW_ENABLED=true` para validar o cadastro, a consulta do plano e a comparação. A área do tutor só exibe checkout HTTPS de oferta mapeada. Dê acesso ao gerenciamento da assinatura pelo portal Hotmart.

O período de acesso segue a próxima cobrança confirmada em um evento de pagamento. Cancelar mantém o período pago, e reembolso ou chargeback da cobrança vigente revoga o acesso premium. Uma conta freemium volta ao Essencial e mantém os pets, QR Codes, anexos e demais registros. O vínculo e a regra de acesso das contas legadas seguem a política anterior.

## Conciliação e reprocessamento

Use a exportação em **Admin → Assinaturas** e o relatório de assinaturas da Hotmart para comparar status, vínculo e vencimento. O histórico mostrado ao tutor registra os eventos associados automaticamente a partir desta migração. Quando o webhook informa o preço da oferta em BRL, a área do tutor mostra a diferença entre o valor registrado e o preço atual do catálogo, se houver.

Para um evento ausente ou rejeitado, confira produto, oferta, versão do webhook e logs da aplicação. Corrija o mapeamento e reenvie a notificação original pelo histórico da Hotmart. A assinatura e o registro do evento são gravados na mesma transação, e eventos já registrados retornam `duplicate`. Para compras com e-mail diferente do cadastro, use o ajuste de vínculo existente em **Admin → Assinaturas** após conferir a titularidade. O Clube não altera vencimento, preço ou status na Hotmart pela interface administrativa.

O ensaio local usa uma base sintética. A validação com ofertas e notificações da conta Hotmart depende da configuração e do ambiente de teste do provedor.

[Webhook de compras Hotmart 2.0](https://developers.hotmart.com/docs/en/2.0.0/webhook/purchase-webhook/) · [Evento de cancelamento](https://developers.hotmart.com/docs/pt-BR/2.0.0/webhook/cancel-subscription-webhook/) · [Relatório de assinaturas](https://help.hotmart.com/pt-BR/article/16302651278093/como-funciona-o-relatorio-sumario-de-assinaturas)
