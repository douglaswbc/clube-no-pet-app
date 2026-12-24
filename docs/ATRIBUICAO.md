# Atribuição de aquisição

Documento operacional das regras implementadas em `src/lib/attribution.ts`, `src/lib/acquisition.ts` e `src/lib/referral-link.ts`.

## O que é registrado

Quando alguém abre `/cadastro` com parâmetros de campanha e conclui o cadastro, o Clube registra um `AcquisitionLead` com:

- `ref` (código de indicação do parceiro);
- `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`;
- caminho de entrada (`landingPath`);
- vínculo interno com parceiro e campanha, quando existirem.

O registro é interno do Clube. O parceiro não recebe nome, e-mail, telefone nem qualquer dado pessoal do tutor.

## Regra first-touch

- A primeira origem registrada para uma conta é mantida.
- Cadastros e confirmações de e-mail podem reenviar os parâmetros; o helper ignora novos registros quando a conta já tem um `AcquisitionLead`.
- `utm_campaign` é vinculado a uma `Campaign` ativa com o mesmo `slug`. Campanhas podem ser criadas em **Admin → Campanhas**.

## Vínculo permanente de indicação

- Todo tutor tem no máximo **um** código vinculado: `Referral` (código de tutor `NP-...`) ou atribuição a `Partner` (código de parceiro) em `AcquisitionLead`. Vale para cadastro pela URL, vínculo manual em Planos/`POST /api/account/referral-link` e checkout.
- Depois de vinculado, outro código retorna `409` e o tutor não consegue remover; só **Admin → Afiliados → Correções** troca o vínculo, com motivo obrigatório e auditoria, e apenas se ainda não houve recompensa.
- O código de parceiro também gera `PartnerCommission` na primeira cobrança aprovada do indicado (percentual `affiliateFirstPercent` como snapshot, repasse manual).

## Sanitização

- Parâmetros são limitados em tamanho e têm caracteres de controle removidos.
- Valores que pareçam e-mail, telefone ou CPF são descartados para evitar PII em parâmetros de campanha.
- Não há fingerprinting, cookie de terceiros ou coleta de IP para atribuição.

## Relatórios

- **Admin → Parceiros → Relatório** mostra apenas contagens agregadas: cadastros atribuídos, origens, campanhas, resgates, benefícios e tags.
- **Admin → Afiliados → Atribuição** inclui o relatório de origem com cadastros, ativações, assinaturas, tags vendidas/ativadas e resgates por `utm_source`, mídia e campanha. Nenhuma linha contém nome, e-mail, telefone, endereço ou localização.
- **Admin → Afiliados → Comissões** lista os créditos por parceiro (com exportação CSV); **Admin → Afiliados → Correções** ajusta vínculos com auditoria.
- Quando o tutor vincula uma tag pela primeira vez, o evento `activated_by_owner` guarda em `TagEvent.metadata` a origem first-touch (fonte, mídia, código, campanha e parceiro) e o lote/tipo da tag. O vínculo é feito pelo código de ativação, sem expor o código no evento.
- Tags vendidas/ativadas no relatório consideram tags com titular atribuído. Uma venda avulsa sem vínculo com conta não é atribuída a um canal; o valor financeiro da tag é operado fora deste banco.
- Funis, coortes, CAC e LTV exigem eventos e custos reconciliados. Enquanto não houver instrumentação first-party suficiente, permanecem como “dados insuficientes”.

## Privacidade e LGPD

- A base legal para o registro é o legítimo interesse na medição de campanhas e o cumprimento de acordos com parceiros, com minimização de dados.
- O tutor pode consultar e exportar os próprios dados em **Conta → Privacidade e dados**.
- A retenção das origens de aquisição é configurável em **Admin → Documentos legais e oferta → Configurações do sistema** (`ATTRIBUTION_RETENTION_DAYS` como fallback, padrão de 730 dias). O expurgo roda em `npm run db:prune` e remove apenas os registros de atribuição além do prazo, preservando campanhas, parceiros e benefícios.
