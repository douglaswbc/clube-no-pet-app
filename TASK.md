# FASE 1 — FUNDAÇÃO, ARQUITETURA E SEGURANÇA

## 8. ESTRATÉGIA DE DESENVOLVIMENTO

Crie uma branch de desenvolvimento apropriada, sem alterar diretamente a branch de produção.

Sugestão:

feature/clube-no-pet-v2

Organize a implementação em fases incrementais.

Cada fase deverá possuir:

- Objetivo.
- Dependências.
- Arquivos afetados.
- Alterações no banco.
- Alterações nas APIs.
- Alterações na interface.
- Testes.
- Critérios de aceitação.
- Riscos.
- Estratégia de rollback.

Não avance sobre uma fase com falhas críticas não resolvidas.

Use feature flags para funcionalidades que ainda não estejam prontas para comercialização.

Não exponha menus vazios, recursos fictícios ou integrações que ainda não estejam configuradas.

---

## 9. BANCO DE DADOS

Mantenha SQLite e Prisma inicialmente.

Não migre automaticamente para PostgreSQL.

Prepare a arquitetura para uma futura migração, evitando dependências desnecessárias de funcionalidades exclusivas do SQLite.

Avalie:

- Integridade referencial.
- Índices.
- Consultas paginadas.
- Transações.
- Concorrência de escrita.
- Integridade dos backups.
- Volume de dados.
- Crescimento de eventos e logs.
- Configuração de persistência na hospedagem.

Antes de qualquer alteração estrutural:

1. Faça backup consistente.
2. Verifique a possibilidade de restauração.
3. Documente as mudanças.
4. Teste em banco de desenvolvimento.
5. Crie scripts de migração e preenchimento de dados quando necessário.
6. Preserve identificadores existentes.
7. Valide a quantidade de registros antes e depois.

Utilize migrações versionadas ou um procedimento equivalente, seguro e documentado para produção.

Não utilize prisma db push diretamente em produção como substituto de um processo controlado de migração.

Valores monetários devem ser armazenados em centavos inteiros.

Datas devem possuir tratamento consistente de timezone.

Utilize America/Sao_Paulo para regras de negócio e exibição brasileira, preservando timestamps adequados para armazenamento.

---

## 10. ARQUITETURA DE SERVIÇOS

Separe responsabilidades de maneira compatível com o projeto.

Centralize regras de:

- Autenticação.
- Autorização.
- Permissões por plano.
- Assinaturas.
- Cobrança.
- Identificação de pets.
- Tags.
- Parceiros.
- Benefícios.
- Notificações.
- Analytics.
- Auditoria.
- Configurações.

Evite regras comerciais duplicadas entre componentes React, rotas API e serviços.

As permissões deverão ser verificadas no servidor.

A interface deverá refletir as permissões retornadas pelo backend, sem constituir a única camada de proteção.

Valide dados de entrada com Zod ou mecanismos já adotados pelo projeto.

Padronize erros, respostas, paginação e tratamento de exceções.

---

# FASE 2 — MODELO FREEMIUM E ASSINATURAS

## 11. NOVOS PLANOS COMERCIAIS

Implemente inicialmente três planos.

### Plano Essencial

Preço: gratuito.

Limite inicial: um pet.

Recursos:

- Cadastro de um pet.
- Identidade digital básica.
- QR Code.
- Compatibilidade com NFC.
- Perfil público de recuperação.
- Contato autorizado com o tutor.
- Modo pet perdido.
- Compartilhamento de localização.
- Acesso básico aos avistamentos relevantes.
- Carteira de vacinação básica.
- Informações essenciais de emergência.
- Acesso às configurações de privacidade.

Não exigir cartão de crédito.

### Plano Proteção Plus

Mensalidade inicial: R$ 9,90.

Anuidade inicial: R$ 97,00.

Limite inicial: um pet.

Recursos:

- Todos os recursos do Essencial.
- Histórico avançado de avistamentos.
- Notificações push.
- Lembretes recorrentes.
- Histórico completo de saúde.
- Carteira de vacinação avançada.
- Anexos e comprovantes.
- Controle de peso.
- Exportação avançada de documentos.
- Configurações adicionais de notificações.

### Plano Família Pet

Mensalidade inicial: R$ 19,90.

Anuidade inicial: R$ 197,00.

Limite inicial: cinco pets.

Recursos:

- Todos os recursos do Proteção Plus.
- Cadastro de múltiplos pets.
- Gestão compartilhada entre responsáveis autorizados.
- Permissões de acesso por responsável.
- Alertas adicionais pelo WhatsApp, quando configurados.
- Clube de benefícios, quando disponível.
- Descontos em parceiros.
- Recursos familiares adicionais.

Não anunciar funcionalidades ainda não implementadas.

A composição comercial deverá ser configurável pelo administrador.

---

## 12. PLANOS DINÂMICOS E PERMISSÕES

Não deixe preços, limites e permissões fixos em componentes da interface.

Implemente um sistema centralizado de planos e permissões.

Avalie a criação das entidades:

- Plan.
- PlanPrice.
- Feature.
- PlanFeature.
- UserSubscription.
- SubscriptionHistory.
- BillingProductMapping.
- PlanVersion.

Adapte os nomes e relações à arquitetura existente.

Não duplique BillingSubscription ou BillingEvent sem necessidade comprovada.

Cada plano deverá permitir configurar:

- Nome.
- Slug.
- Descrição.
- Status.
- Visibilidade.
- Ordem de exibição.
- Destaque comercial.
- Preço mensal.
- Preço anual.
- Preço promocional.
- Vigência promocional.
- Limite de pets.
- Limite de responsáveis.
- Limites de armazenamento.
- Recursos disponíveis.
- Links de checkout.
- Identificadores de produtos externos.
- Versão da oferta.

Crie um catálogo central de permissões com identificadores estáveis.

Exemplos:

- pet.create
- pet.limit
- pet.identity
- pet.qrcode
- pet.nfc
- pet.lost_mode
- pet.sighting.basic
- pet.sighting.history
- pet.vaccination.basic
- pet.vaccination.advanced
- pet.weight
- pet.reminders
- pet.documents
- pet.shared_access
- notification.push
- notification.whatsapp
- benefits.access
- export.advanced

Implemente funções centralizadas equivalentes a:

- getUserPlan.
- getUserEntitlements.
- hasFeature.
- getFeatureLimit.
- requireFeature.
- canCreatePet.

Não obrigue a utilização desses nomes caso o projeto possua convenções melhores.

Alterações administrativas em planos deverão gerar registros de auditoria.

Mudanças de preço não deverão alterar automaticamente cobranças de assinantes existentes.

Implemente versionamento ou snapshots de condições comerciais quando necessário.

---

## 13. CADASTRO GRATUITO E ONBOARDING

Permita criar conta sem pagamento.

Fluxo:

1. Usuário acessa a landing page.
2. Clica em cadastrar meu pet grátis.
3. Informa os dados necessários.
4. Verifica o e-mail.
5. Aceita os documentos legais vigentes.
6. Cria o primeiro pet.
7. Configura informações de identificação.
8. Visualiza a identidade digital.
9. Acessa o dashboard.
10. Conhece os recursos premium.

Reutilize a autenticação existente sempre que possível.

Implemente:

- Validação de e-mail.
- Prevenção de cadastros automatizados abusivos.
- Recuperação de senha.
- Expiração de códigos.
- Limites de tentativas.
- Mensagens de erro claras.
- Estados de carregamento.
- Prevenção de duplicidade de contas.
- Consentimentos versionados.
- Onboarding retomável.

Não solicite endereço residencial obrigatório para concluir o cadastro.

Não torne o telefone público por padrão.

Permita ao tutor controlar as informações exibidas publicamente.

---

## 14. ASSINATURAS E INTEGRAÇÃO HOTMART

Preserve a integração existente.

Analise os fluxos atuais de:

- Compra aprovada.
- Renovação.
- Cancelamento.
- Expiração.
- Reembolso.
- Chargeback.
- Inadimplência.
- Atualização de assinatura.

Crie uma camada de integração de pagamentos que permita adicionar outros provedores futuramente.

Não implemente Stripe ou Mercado Pago nesta fase sem necessidade ou autorização adicional.

Implemente:

- Mapeamento de produtos Hotmart para planos.
- Mapeamento de ofertas mensais e anuais.
- Vinculação segura entre comprador e conta.
- Validação de autenticidade dos webhooks.
- Idempotência.
- Tratamento de eventos fora de ordem.
- Histórico de eventos.
- Reconciliação de assinaturas.
- Registro de falhas.
- Reprocessamento administrativo seguro.

Nunca conceda acesso premium apenas porque o usuário retornou de uma página de checkout.

O acesso deverá depender de confirmação confiável do pagamento.

Não considere alteração de preço no painel suficiente para modificar uma oferta externa da Hotmart.

Exiba divergências entre preços internos e ofertas externas quando detectáveis.

Preserve assinantes antigos e suas condições contratadas.

Não migre assinantes existentes para valores novos sem uma regra comercial explícita.

---

## 15. UPGRADE, DOWNGRADE E CANCELAMENTO

O usuário deverá conseguir:

- Consultar o plano atual.
- Consultar os recursos disponíveis.
- Comparar planos.
- Solicitar upgrade.
- Consultar a validade da assinatura.
- Consultar o histórico disponível.
- Acessar o gerenciamento de pagamento do provedor.
- Solicitar ou acessar o fluxo de cancelamento.

Após o término efetivo da assinatura:

- Retornar ao plano gratuito.
- Preservar todos os dados.
- Manter QR Codes existentes funcionais.
- Manter identificação básica.
- Manter acesso aos recursos essenciais de recuperação.
- Restringir apenas recursos premium.

Caso o usuário possua mais pets que o limite do plano gratuito:

- Não excluir pets.
- Permitir selecionar o pet principal para gestão completa gratuita.
- Preservar a identificação pública básica dos pets existentes.
- Restringir novas inclusões e recursos premium excedentes.
- Informar claramente as limitações.
- Permitir exportação de dados pessoais.

Não utilizar situações de emergência como mecanismo coercitivo de venda.

---

# FASE 3 — NOVO PAINEL ADMINISTRATIVO

## 16. DIRETRIZES DE INTERFACE ADMINISTRATIVA

Reestruture /admin para uma arquitetura modular.

Substitua a navegação excessivamente concentrada em abas por um menu lateral responsivo.

Desktop:

- Sidebar fixa ou recolhível.
- Cabeçalho administrativo.
- Breadcrumbs.
- Busca administrativa quando aplicável.
- Área de conteúdo.
- Indicadores de carregamento.
- Filtros.
- Paginação.
- Ações contextuais.

Mobile:

- Menu lateral em drawer.
- Navegação acessível.
- Tabelas adaptadas.
- Formulários responsivos.
- Ausência de overflow horizontal desnecessário.

Preserve a identidade visual da marca.

Utilize componentes existentes, incluindo diálogos de confirmação e notificações.

Não utilize window.alert ou window.confirm quando houver componentes próprios.

Crie rotas administrativas modulares, evitando um único componente excessivamente grande.

---

## 17. ESTRUTURA COMPLETA DO MENU ADMINISTRATIVO

### PRINCIPAL

1. Visão geral.
2. Analytics.

### GESTÃO

3. Usuários.
4. Pets.
5. Assinaturas.
6. Planos e permissões.
7. Financeiro.

### PRODUTOS E PARCERIAS

8. Tags inteligentes.
9. Produtos e pedidos.
10. Parceiros.
11. Benefícios.
12. Afiliados.

### COMUNICAÇÃO

13. Notificações.
14. E-mails.
15. Conteúdos.
16. Suporte.

### CONFIGURAÇÕES

17. Site e SEO.
18. Documentos legais.
19. Integrações.
20. Sistema.
21. Segurança.
22. Monitoramento e backups.
23. Auditoria.

Monitoramento e backups poderão possuir rotas e submenus separados.

Os módulos de fases futuras deverão permanecer ocultos até estarem operacionais.

---

## 18. MÓDULO ADMIN — VISÃO GERAL

Crie um dashboard executivo com indicadores reais.

Indicadores:

- Total de usuários.
- Novos usuários.
- Usuários gratuitos.
- Usuários premium.
- Assinaturas ativas.
- Assinaturas expiradas.
- Pets cadastrados.
- Pets em modo perdido.
- Tags cadastradas.
- Tags ativadas.
- Parceiros ativos.
- Benefícios resgatados.
- Receita recorrente mensal.
- Receita anualizada.
- Receita de produtos.
- Taxa de conversão.
- Cancelamentos.
- Falhas operacionais.

Permita filtrar por:

- Hoje.
- Últimos sete dias.
- Últimos 30 dias.
- Últimos 90 dias.
- Mês atual.
- Período personalizado.

Inclua gráficos de:

- Crescimento de usuários.
- Cadastros de pets.
- Evolução das assinaturas.
- Distribuição por plano.
- Receita recorrente.
- Ativações de tags.
- Cancelamentos.

Inclua uma central de operações com:

- Estado do banco.
- Estado das rotinas agendadas.
- Último backup.
- Último webhook recebido.
- Falhas de notificações.
- Erros recentes.
- Alertas administrativos.

Nunca apresente números fictícios como dados reais.

---

## 19. MÓDULO ADMIN — ANALYTICS

Implemente analytics first-party, respeitando privacidade e minimização de dados.

Eventos sugeridos:

- account_created.
- email_verified.
- onboarding_started.
- onboarding_completed.
- pet_created.
- pet_profile_completed.
- qr_generated.
- public_profile_viewed.
- sighting_location_shared.
- lost_mode_enabled.
- lost_mode_disabled.
- checkout_started.
- subscription_activated.
- subscription_cancelled.
- subscription_expired.
- tag_activated.
- benefit_redeemed.
- reminder_created.

Registre apenas informações necessárias.

Não inclua coordenadas, senhas, tokens, dados médicos ou endereços em eventos analíticos.

Implemente relatórios de:

- Funil de cadastro.
- Funil de ativação.
- Conversão por plano.
- Retenção por coorte.
- Usuários ativos.
- Origem de aquisição.
- Campanhas UTM.
- Conversão por parceiro.
- Conversão por afiliado.
- Utilização de funcionalidades.

Defina formalmente os indicadores:

MRR: soma das receitas recorrentes normalizadas mensalmente de assinaturas ativas.

ARR: MRR multiplicado por 12.

ARPU: receita recorrente mensal dividida pela quantidade de usuários ativos pagantes, com identificação explícita da definição utilizada.

Churn: proporção de clientes pagantes perdidos em relação à base pagante inicial do período.

Conversão: proporção de usuários elegíveis que se tornaram pagantes dentro de uma janela definida.

CAC: investimento de aquisição dividido por novos clientes adquiridos, somente quando houver dados confiáveis.

LTV: estimativa baseada em receita, margem e retenção, com metodologia documentada.

Não calcule CAC ou LTV fictícios.

Exiba dados insuficientes quando necessário.

---

## 20. MÓDULO ADMIN — USUÁRIOS

Permita:

- Listar usuários.
- Pesquisar por nome e e-mail.
- Filtrar por plano.
- Filtrar por status.
- Filtrar por data de cadastro.
- Consultar detalhes da conta.
- Consultar quantidade de pets.
- Consultar assinatura.
- Consultar atividade relevante.
- Consultar sessões.
- Revogar sessões.
- Suspender conta.
- Reativar conta.
- Conceder acesso promocional com validade.
- Revogar acesso promocional.
- Consultar consentimentos.
- Processar solicitações de privacidade.

Não permitir visualizar senhas, códigos secretos ou tokens de sessão.

Ações sensíveis deverão exigir confirmação e justificativa.

Não implementar impersonação administrativa por padrão.

Caso seja necessária futuramente, deverá possuir autorização específica, duração limitada e auditoria completa.

---

## 21. MÓDULO ADMIN — PETS

Permita:

- Listar pets.
- Pesquisar por nome.
- Filtrar por espécie.
- Filtrar por raça.
- Filtrar por situação da identificação.
- Filtrar por modo perdido.
- Consultar tutor responsável.
- Consultar data de cadastro.
- Consultar tags vinculadas.
- Consultar status de recuperação.
- Consultar quantidade de avistamentos.
- Identificar registros inconsistentes.
- Gerenciar casos de abuso.

Restrinja a visualização de informações pessoais e coordenadas a administradores autorizados e situações justificadas.

Não crie um mapa público ou administrativo indiscriminado contendo endereços residenciais dos usuários.

Não permita transferir a titularidade de um pet sem validação adequada.

---

## 22. MÓDULO ADMIN — ASSINATURAS

Permita:

- Listar assinaturas.
- Consultar plano.
- Consultar provedor.
- Consultar identificadores externos.
- Consultar status.
- Consultar vigência.
- Consultar histórico.
- Consultar eventos de cobrança.
- Identificar divergências.
- Executar reconciliação.
- Reprocessar eventos elegíveis.
- Consultar cancelamentos.
- Consultar reembolsos.
- Consultar chargebacks.

Diferencie claramente:

- Status comercial.
- Status do pagamento.
- Status do acesso.
- Status informado pelo provedor.

Não permita que uma alteração administrativa simule pagamento confirmado.

A concessão manual de acesso deverá ser registrada separadamente.

---

## 23. MÓDULO ADMIN — PLANOS E PERMISSÕES

Permita:

- Criar planos.
- Editar planos.
- Duplicar planos.
- Arquivar planos.
- Ativar ou desativar ofertas.
- Configurar preços.
- Configurar periodicidade.
- Configurar limites.
- Configurar permissões.
- Configurar destaque.
- Configurar ordenação.
- Configurar links de checkout.
- Mapear produtos Hotmart.
- Configurar promoções.
- Visualizar quantidade de usuários por plano.
- Consultar histórico de alterações.

Não permitir excluir planos que possuam assinaturas vinculadas.

Preserve condições contratadas por assinantes existentes.

Recursos essenciais de identificação e recuperação deverão possuir proteção contra desativação administrativa acidental.

---

## 24. MÓDULO ADMIN — FINANCEIRO

Implemente:

- Receita recorrente.
- Receita avulsa.
- Receita mensal.
- Receita anual.
- Receita por plano.
- Receita por produto.
- Receita por provedor.
- Reembolsos.
- Chargebacks.
- Comissões.
- Taxas conhecidas.
- Exportação CSV.

Diferencie:

- Receita bruta.
- Receita líquida conhecida.
- Valores pendentes.
- Valores reembolsados.
- Taxas do provedor.
- Comissões.
- Valores não reconciliados.

Não apresente receita estimada como receita recebida.

Não apresente lucro líquido sem conhecer os custos necessários.

---

## 25. MÓDULO ADMIN — TAGS INTELIGENTES

Implemente gestão completa de:

- Tags.
- Lotes.
- Identificadores.
- Tipos de tag.
- Status.
- Ativações.
- Vinculações.
- Transferências.
- Bloqueios.
- Substituições.
- Distribuição.
- Parceiros responsáveis.

Permita:

- Gerar lotes.
- Exportar identificadores.
- Exportar URLs.
- Gerar QR Codes.
- Exportar materiais para produção.
- Consultar histórico.
- Identificar tags não ativadas.
- Identificar tags danificadas.
- Identificar tags substituídas.
- Revogar uma tag.

Não permitir que uma pessoa vincule uma tag já pertencente a outro usuário sem autorização.

As regras detalhadas estão na fase específica de tags.

---

## 26. MÓDULO ADMIN — PRODUTOS E PEDIDOS

Crie estrutura para produtos físicos.

Tipos iniciais:

- Tag QR Code.
- Tag NFC.
- Tag NFC e QR Code.
- Coleira artesanal.
- Kit de proteção.
- Coleira com tag.
- Outros acessórios.

Permita gerenciar:

- Nome.
- Descrição.
- SKU.
- Imagens.
- Preço.
- Custo.
- Estoque.
- Variações.
- Tamanho.
- Cor.
- Status.
- Peso e dimensões, quando necessários.
- Disponibilidade.
- Parceiro fornecedor.

Pedidos:

- Número.
- Cliente.
- Itens.
- Quantidades.
- Valores.
- Status do pagamento.
- Status operacional.
- Entrega.
- Código de rastreamento.
- Histórico.

Implemente controle de estoque transacional.

Não permita estoque negativo por concorrência.

Não confunda rastreamento de entrega com localização de animais.

Inicialmente, permita comercialização por checkout externo ou fluxo manual controlado.

Não implemente um checkout próprio de cartões.

Não disponibilize vendas online completas até existir confirmação confiável de pagamento e processo de entrega.

---

## 27. MÓDULO ADMIN — PARCEIROS

Permita cadastrar:

- Pet shops.
- Clínicas veterinárias.
- Banho e tosa.
- Hospedagens.
- Adestradores.
- Lojas de produtos pet.
- Outros estabelecimentos relacionados.

Campos:

- Nome comercial.
- Razão social, quando necessária.
- CNPJ, quando aplicável.
- Categoria.
- Logotipo.
- Descrição.
- Cidade.
- Estado.
- Endereço comercial.
- Telefone comercial.
- WhatsApp.
- Site.
- Redes sociais.
- Horários.
- Status.
- Data de início da parceria.
- Responsável comercial.
- Observações privadas.

Permita:

- Aprovar parceiros.
- Suspender parceiros.
- Vincular benefícios.
- Vincular lotes de tags.
- Gerar links de indicação.
- Consultar cadastros originados.
- Consultar ativações.
- Consultar resgates.

Não exponha informações internas de negociação aos usuários.

---

## 28. MÓDULO ADMIN — BENEFÍCIOS

Permita criar:

- Descontos percentuais.
- Descontos em valores fixos.
- Cupons.
- Ofertas especiais.
- Benefícios por plano.
- Benefícios por região.

Configure:

- Parceiro.
- Título.
- Descrição.
- Imagem.
- Regras.
- Planos elegíveis.
- Data de início.
- Data de término.
- Quantidade disponível.
- Limite por usuário.
- Código promocional.
- Status.

Implemente:

- Validação de elegibilidade.
- Registro de resgates.
- Controle de utilização.
- Prevenção de duplicidade.
- Expiração.
- Auditoria.

Não anuncie benefícios sem parceiros reais e condições confirmadas.

---

## 29. MÓDULO ADMIN — AFILIADOS

Preserve a integração ou configuração de afiliados existente.

Permita:

- Gerenciar links de indicação.
- Identificar origens de cadastro.
- Consultar conversões.
- Consultar comissões confirmadas.
- Consultar comissões pendentes.
- Configurar campanhas.
- Gerenciar parceiros indicadores.

Caso a Hotmart seja responsável pelo pagamento de comissões, não duplique pagamentos internamente.

Diferencie afiliados comerciais, parceiros distribuidores e indicações de usuários.

Não registre comissões como devidas sem regras contratuais e confirmação da venda.

---

## 30. MÓDULO ADMIN — NOTIFICAÇÕES

Implemente uma central de notificações com:

- Notificações push.
- Notificações transacionais.
- Alertas de avistamentos.
- Lembretes de saúde.
- Alertas de assinatura.
- Alertas operacionais.
- Histórico de envio.
- Falhas.
- Tentativas.
- Reprocessamento seguro.

Permita filtrar por:

- Canal.
- Tipo.
- Status.
- Data.
- Usuário autorizado.

Respeite preferências e consentimentos.

Não permita envio indiscriminado de campanhas para todos os usuários.

Implemente confirmação e segmentação para comunicações em massa.

Evite notificações duplicadas.

---

## 31. MÓDULO ADMIN — E-MAILS

Preserve a integração existente com Resend, caso confirmada.

Crie gestão de modelos transacionais:

- Boas-vindas.
- Verificação de e-mail.
- Recuperação de acesso.
- Ativação de assinatura.
- Renovação.
- Expiração.
- Cancelamento.
- Ativação de tag.
- Avistamento.
- Lembretes.
- Suporte.

Permita:

- Visualizar modelos.
- Editar conteúdo permitido.
- Pré-visualizar.
- Enviar teste.
- Consultar histórico.
- Consultar falhas.

Valide variáveis disponíveis.

Não permita inserção arbitrária de código executável nos modelos.

Segredos da integração devem permanecer no ambiente do servidor.

---

## 32. MÓDULO ADMIN — CONTEÚDOS

Transforme os conteúdos existentes em uma biblioteca organizada.

Categorias:

- Receitas de petiscos.
- Passeios.
- Cuidados básicos.
- Segurança.
- Saúde preventiva.
- Bem-estar.
- Utilização do aplicativo.

Permita:

- Criar conteúdo.
- Editar conteúdo.
- Publicar.
- Despublicar.
- Arquivar.
- Organizar categorias.
- Definir imagens.
- Configurar acesso por plano.
- Definir destaque.
- Definir ordenação.

Preserve favoritos e checklists existentes.

Não publique orientações veterinárias potencialmente perigosas.

Conteúdos de saúde deverão informar que não substituem avaliação profissional.

---

## 33. MÓDULO ADMIN — SUPORTE

Implemente um sistema básico de chamados.

Categorias:

- Acesso.
- Pagamento.
- Assinatura.
- Cadastro de pet.
- Identificação.
- Tags.
- Localização.
- Privacidade.
- Problemas técnicos.
- Outros.

Status:

- Aberto.
- Em atendimento.
- Aguardando usuário.
- Resolvido.
- Encerrado.

Permita:

- Consultar chamados.
- Responder.
- Alterar status.
- Definir prioridade.
- Atribuir responsável.
- Consultar histórico.
- Registrar observações internas.

Não exibir informações internas ao usuário final.

Não utilizar chamados para armazenar senhas ou credenciais.

---

## 34. MÓDULO ADMIN — SITE E SEO

Permita configurar, de maneira segura:

- Nome da marca.
- Logotipo.
- Favicon.
- Descrição institucional.
- Headline.
- Subheadline.
- CTAs.
- Imagens.
- Seções habilitadas.
- Perguntas frequentes.
- Links institucionais.
- Redes sociais.
- Contatos.
- Metadados SEO.
- Open Graph.
- Domínio público canônico.

Preserve a segurança da renderização.

Não permita JavaScript arbitrário inserido pelo administrador.

Não transforme o painel em um editor de código HTML irrestrito.

A página pública deverá refletir configurações válidas sem rebuild quando tecnicamente apropriado.

---

## 35. MÓDULO ADMIN — DOCUMENTOS LEGAIS

Preserve LegalSettings e os documentos existentes.

Permita gerenciar:

- Termos de uso.
- Política de privacidade.
- Política de cancelamento.
- Política de reembolso.
- Política de cookies, quando aplicável.
- Dados da empresa.
- CNPJ.
- Endereço comercial.
- E-mail de suporte.
- Canal de privacidade.
- Versões.
- Datas de vigência.
- Histórico de publicação.
- Aceites.

Mudanças relevantes deverão permitir solicitar novo aceite.

Não invente CNPJ, endereço empresarial ou informações jurídicas.

Não considere documentos gerados automaticamente como juridicamente validados.

Disponibilize campos para revisão e publicação pelo responsável.

---

## 36. MÓDULO ADMIN — INTEGRAÇÕES

Crie uma central de integrações para:

- Hotmart.
- Resend.
- Web Push.
- VAPID.
- WhatsApp.
- Analytics.
- Futuras integrações de pagamento.

Exiba:

- Status de configuração.
- Disponibilidade.
- Última comunicação.
- Último erro.
- Eventos recentes.
- Configurações públicas permitidas.
- Instruções de configuração.

Nunca exiba segredos completos.

Não armazene JWT_SECRET, ADMIN_PASSWORD, CRON_SECRET, VAPID_PRIVATE_KEY ou credenciais equivalentes em campos administrativos comuns.

Utilize variáveis de ambiente ou um gerenciador seguro de segredos.

---

## 37. MÓDULO ADMIN — SISTEMA

Permita gerenciar:

- Nome da aplicação.
- URL pública.
- URL da loja.
- E-mail de suporte.
- E-mail operacional.
- Fuso horário.
- Configurações de retenção.
- Feature flags.
- Modo manutenção.
- Configurações de cadastro.
- Configurações de notificações.
- Limites operacionais.

Respeite as orientações existentes do AGENTS.md para LegalSettings e fallback de variáveis de ambiente.

Caso seja necessário separar configurações legais e operacionais, faça uma migração compatível, preservando valores existentes.

Não permita alterar parâmetros críticos sem validação.

O modo manutenção não deverá desativar inadvertidamente a página pública de recuperação de animais.

---

## 38. MÓDULO ADMIN — SEGURANÇA

Implemente contas administrativas individuais.

Avalie a criação de:

- AdminUser.
- AdminRole.
- AdminPermission.
- AdminSession.

Perfis sugeridos:

Superadministrador:

- Acesso integral.
- Gestão de administradores.
- Configurações críticas.

Operações:

- Gestão de usuários.
- Gestão de pets.
- Gestão de tags.
- Operações comerciais.

Financeiro:

- Assinaturas.
- Receitas.
- Pedidos.
- Relatórios financeiros.

Suporte:

- Chamados.
- Consultas limitadas.
- Atendimento.

Marketing:

- Conteúdos.
- Parceiros.
- Benefícios.
- Site.
- Analytics autorizado.

Implemente RBAC no servidor.

Implemente autenticação em dois fatores para administradores.

Utilize mecanismo consolidado e seguro, preferencialmente TOTP ou solução equivalente.

Implemente códigos de recuperação protegidos.

Preserve um procedimento seguro de recuperação administrativa.

Não desative o acesso administrativo antigo antes de validar o novo fluxo.

Ações críticas deverão exigir autenticação recente ou confirmação adicional.

---

## 39. MÓDULO ADMIN — MONITORAMENTO E BACKUPS

Implemente:

- Saúde da aplicação.
- Saúde do banco.
- Status das integrações.
- Última execução de cron.
- Duração das rotinas.
- Erros recentes.
- Falhas de notificações.
- Espaço em disco, quando disponível.
- Status de backups.
- Histórico de backups.
- Tamanho dos arquivos.
- Verificação de integridade.
- Política de retenção.

Preserve scripts existentes.

Não execute comandos arbitrários a partir do painel.

Não permita restaurar automaticamente um banco de produção por meio de um clique simples.

Restauração deverá seguir procedimento operacional documentado, com confirmação e validação.

Backups deverão incluir, conforme necessário:

- Banco de dados.
- Arquivos enviados.
- Configurações não secretas.
- Metadados necessários para restauração.

Backups externos deverão possuir proteção de acesso e criptografia apropriada.

---

## 40. MÓDULO ADMIN — AUDITORIA

Evolua AdminAuditLog.

Registre:

- Administrador.
- Ação.
- Entidade.
- Identificador.
- Data.
- Resultado.
- Justificativa, quando necessária.
- Alterações relevantes com dados sensíveis mascarados.

Eventos obrigatórios:

- Login administrativo.
- Falhas de autenticação.
- Alteração de permissões.
- Alteração de planos.
- Alteração de preços.
- Suspensão de usuários.
- Concessão manual de acesso.
- Revogação de acesso.
- Alteração de titularidade.
- Bloqueio de tags.
- Alterações financeiras administrativas.
- Alterações de documentos legais.
- Alterações de configurações críticas.

Logs de auditoria não deverão ser editáveis por administradores comuns.

Não registre senhas, tokens ou credenciais.

---

# FASE 4 — LANDING PAGE E ÁREA DO TUTOR

## 41. NOVA LANDING PAGE

Reestruture a página pública para apresentar um produto SaaS, não um infoproduto.

Headline inicial:

Seu pet protegido. Sua tranquilidade em dia.

Subheadline:

Identificação inteligente, alertas de localização e toda a saúde do seu melhor amigo em um só lugar.

CTA principal:

Cadastrar meu pet grátis.

CTA secundário:

Conhecer como funciona.

Microcopy:

Sem cartão de crédito. Sem precisar baixar aplicativo.

A página deverá possuir:

1. Cabeçalho.
2. Hero.
3. Benefícios principais.
4. Demonstração da identidade digital.
5. Explicação de funcionamento.
6. Segurança e recuperação.
7. Saúde e rotina.
8. Tags inteligentes, quando disponíveis.
9. Comparação de planos.
10. Benefícios de parceiros, quando disponíveis.
11. Provas sociais reais, quando existentes.
12. Perguntas frequentes.
13. CTA final.
14. Rodapé institucional.

Substitua expressões como RG Oficial Pet por Identidade Digital Pet ou RG Digital Pet.

Não apresente o documento como identificação oficial governamental.

Não afirme integração com SinPatinhas sem implementação e autorização comprovadas.

Não prometa recuperação garantida de animais.

Não anuncie GPS em tempo real.

Explique claramente que a localização depende de alguém acessar a identificação e autorizar o compartilhamento.

---

## 42. DEMONSTRAÇÃO PÚBLICA

Crie uma demonstração interativa da identidade digital.

Utilize um pet fictício identificado como demonstração.

A demonstração deverá apresentar:

- Foto ilustrativa.
- Nome.
- Identidade digital.
- QR Code demonstrativo.
- Contato fictício ou desabilitado.
- Modo perdido demonstrativo.
- Simulação visual do fluxo de localização.

Não envie notificações reais a partir da demonstração.

Não solicite localização real desnecessariamente.

Não utilize dados de clientes reais.

Não registre a demonstração como um avistamento verdadeiro.

---

## 43. NOVA NAVEGAÇÃO DO TUTOR

Organize a aplicação em:

### Início

- Saudação.
- Pet selecionado.
- Status da identificação.
- Próximos lembretes.
- Atalhos.
- Avisos relevantes.
- Modo pet perdido.

### Meus pets

- Lista de pets.
- Cadastro.
- Edição.
- Identidade digital.
- QR Code.
- Tags.
- Responsáveis.
- Informações de emergência.
- Localizações.

### Saúde

- Vacinas.
- Lembretes.
- Controle de peso.
- Histórico.
- Documentos.
- Informações veterinárias.

### Clube

- Benefícios.
- Parceiros.
- Conteúdos.
- Receitas.
- Guias de passeio.
- Produtos disponíveis.

### Conta

- Dados pessoais.
- Plano atual.
- Assinatura.
- Preferências.
- Notificações.
- Privacidade.
- Sessões.
- Suporte.
- Exportação de dados.
- Exclusão de conta.

Utilize navegação inferior no mobile quando apropriado.

Utilize navegação lateral ou superior no desktop.

Não sobrecarregue a interface com funcionalidades indisponíveis.

---

## 44. EXPERIÊNCIA DE UPGRADE

Quando um usuário tentar utilizar um recurso premium:

- Explique o benefício.
- Informe o plano necessário.
- Apresente o preço vigente.
- Permita conhecer os planos.
- Permita fechar a oferta.
- Preserve o contexto da ação.

Não utilize pop-ups excessivos.

Não interrompa ações essenciais de recuperação.

Não utilize contagem regressiva fictícia.

Não utilize escassez artificial.

---

## 45. MODO PET PERDIDO E GEOLOCALIZAÇÃO

Audite a implementação existente de:

- PetSighting.
- recoveryToken.
- shareToken.
- dedupeKey.
- latitude.
- longitude.
- accuracy.
- source.
- status.
- locationSharedAt.
- notificationSentAt.

Preserve a rota pública existente, incluindo /encontrado/[token], caso confirmada.

Diferencie claramente:

1. Visualização do perfil.
2. Leitura de QR Code.
3. Acesso via NFC.
4. Acesso por link.
5. Localização efetivamente compartilhada.
6. Avistamento confirmado.

Uma visualização não deverá ser tratada como localização confirmada.

O acesso por URL não permite determinar com certeza se houve leitura física de QR Code ou NFC.

Utilize parâmetros de origem apenas como informação indicativa, quando disponíveis.

A localização deverá ser solicitada somente após ação explícita do visitante.

Implemente ou preserve:

- Consentimento.
- Tratamento de permissão negada.
- Tratamento de indisponibilidade.
- Timeout.
- Validação de coordenadas.
- Validação de precisão.
- Deduplicação.
- Rate limiting.
- Proteção contra crawlers e prefetch.
- Prevenção de abuso.
- Notificação ao tutor.
- Histórico.
- Retenção de dados.

Não exponha coordenadas dos avistamentos na página pública.

Permita ao tutor visualizar:

- Data.
- Horário.
- Origem indicativa.
- Precisão informada.
- Status.
- Mapa.
- Link para navegação.

Não apresente localização como rastreamento contínuo.

Crie um cartaz de pet perdido compartilhável com dados públicos autorizados pelo tutor.

---

# FASE 5 — TAGS INTELIGENTES E PRODUTOS FÍSICOS

## 46. ARQUITETURA DE TAGS

Implemente uma entidade própria para tags físicas.

Avalie:

- Tag.
- TagBatch.
- TagActivation.
- TagAssignment.
- TagEvent.

Cada tag deverá possuir:

- Identificador interno.
- Token público aleatório e não enumerável.
- Código de ativação separado.
- Tipo.
- Lote.
- Status.
- Data de criação.
- Data de ativação.
- Pet vinculado.
- Titular.
- Parceiro distribuidor.
- Histórico.

O token público não deverá funcionar como credencial de propriedade.

O código de ativação deverá possuir proteção adequada, preferencialmente armazenamento em hash.

---

## 47. CICLO DE VIDA DAS TAGS

Status sugeridos:

- Gerada.
- Em produção.
- Disponível.
- Distribuída.
- Vendida.
- Ativada.
- Vinculada.
- Bloqueada.
- Substituída.
- Revogada.

Fluxo:

1. Administrador cria lote.
2. Sistema gera identificadores.
3. Administrador exporta URLs e QR Codes.
4. Tags são produzidas.
5. Tags são distribuídas.
6. Tutor recebe uma tag.
7. Tutor acessa o endereço público.
8. Tutor autentica-se.
9. Tutor comprova posse com código de ativação.
10. Tutor seleciona um pet.
11. Sistema vincula a tag.
12. A tag passa a exibir a identificação do animal.

Ativação e vinculação deverão ser transacionais.

Impeça que duas contas ativem simultaneamente a mesma tag.

Uma tag ainda não ativada não deverá revelar informações pessoais.

---

## 48. COMPATIBILIDADE COM QR CODE E NFC

Utilize URLs HTTPS estáveis.

O NFC poderá armazenar a mesma URL pública utilizada pelo QR Code.

Não exigir Web NFC para leitura comum.

A leitura deverá funcionar pelo mecanismo nativo do dispositivo.

A gravação física de tags poderá ser realizada externamente.

Não prometer compatibilidade universal de gravação NFC pelo navegador.

Preserve todos os QR Codes e links NFC antigos.

Não altere recoveryToken existente sem necessidade de segurança e procedimento de recuperação.

Permita substituir uma tag sem alterar a identidade principal do animal.

---

## 49. GESTÃO DE TAGS PELO TUTOR

Permita:

- Consultar tags vinculadas.
- Ativar nova tag.
- Identificar status.
- Vincular a um pet.
- Solicitar substituição.
- Bloquear tag perdida.
- Desvincular quando permitido.
- Consultar histórico relevante.

Transferências entre contas deverão exigir comprovação de autorização.

Não permita apropriação de tags pela simples leitura pública.

---

## 50. OFERTAS COMERCIAIS INICIAIS

Configure produtos sugeridos, inicialmente como rascunhos:

- Tag inteligente: R$ 39,90.
- Tag com um ano de Proteção Plus: R$ 119,90.
- Coleira com tag: faixa inicial de R$ 79,90 a R$ 129,90.
- Renovação anual Proteção Plus: R$ 97,00.

Os valores são hipóteses comerciais.

Não publicar automaticamente sem validação de:

- Custo de produção.
- Embalagem.
- Frete.
- Impostos.
- Taxas.
- Comissões.
- Margem.

Permita ao administrador ajustar preços.

---

# FASE 6 — PARCEIROS E CLUBE DE BENEFÍCIOS

## 51. DISTRIBUIÇÃO B2B2C

Implemente estrutura para que estabelecimentos parceiros possam indicar o Clube Nó Pet.

Cada parceiro poderá possuir:

- Código de indicação.
- Link de cadastro.
- QR Code de divulgação.
- Lotes de tags associados.
- Relatórios de ativações.
- Indicadores comerciais.

Registre a origem de aquisição de maneira transparente.

Não permita que um parceiro tenha acesso automático aos dados pessoais dos tutores indicados.

Não compartilhe histórico de saúde sem autorização específica.

Inicialmente, o administrador será responsável pela gestão dos parceiros.

---

## 52. ÁREA DE BENEFÍCIOS DO TUTOR

Permita visualizar:

- Parceiros ativos.
- Categorias.
- Cidade.
- Benefícios disponíveis.
- Condições.
- Validade.
- Elegibilidade.
- Contato comercial.

Implemente filtros por região e categoria.

Não exigir localização precisa para consultar parceiros.

Permita selecionar cidade manualmente.

Resgates deverão gerar registro verificável.

Não marcar um benefício como utilizado sem confirmação adequada.

---

## 53. FUTURA ÁREA DO PARCEIRO

Prepare a arquitetura para /parceiro.

A área deverá permanecer desabilitada até possuir autenticação, autorização e funcionalidades completas.

Escopo futuro:

- Login de parceiro.
- Gestão de perfil comercial.
- Consulta de tags distribuídas.
- Consulta de indicações.
- Consulta de benefícios.
- Validação de resgates.
- Relatórios próprios.

Implemente isolamento de dados entre parceiros.

Um parceiro nunca deverá acessar registros pertencentes a outro.

Não conceda permissões administrativas globais a parceiros.

---

# FASE 7 — COMUNICAÇÃO, RETENÇÃO E CRESCIMENTO

## 54. NOTIFICAÇÕES MULTICANAL

Centralize os canais:

- Web Push.
- E-mail.
- Notificações internas.
- WhatsApp, quando configurado.

Implemente preferências por usuário e por categoria.

Categorias:

- Segurança.
- Avistamentos.
- Saúde.
- Assinatura.
- Suporte.
- Benefícios.
- Marketing.

Diferencie comunicações transacionais de promocionais.

Respeite consentimentos.

Permita desativar comunicações promocionais.

Não desative alertas essenciais por erro de configuração comercial.

---

## 55. INTEGRAÇÃO WHATSAPP

Prepare integração oficial por meio da WhatsApp Business Platform ou provedor autorizado.

Não utilize automações não oficiais baseadas em sessões pessoais do WhatsApp.

Implemente:

- Opt-in.
- Registro de consentimento.
- Preferências.
- Templates aprovados.
- Identificação de categoria.
- Registro de envio.
- Registro de entrega, quando disponível.
- Controle de custos.
- Rate limiting.
- Tratamento de falhas.
- Prevenção de duplicidade.

Exemplos de eventos:

- Localização compartilhada.
- Lembrete de vacinação.
- Aviso de assinatura.
- Atualização de chamado.

Não enviar mensagens reais até a integração estar configurada e autorizada.

Não classificar mensagens promocionais como utilidade de forma indevida.

Não incluir coordenadas ou informações pessoais desnecessárias em mensagens.

---

## 56. ESTRATÉGIA DE RETENÇÃO

Implemente mecanismos úteis e não manipulativos:

- Lembretes de vacinação.
- Lembretes de cuidados.
- Avisos de perfil incompleto.
- Sugestões de atualização de contatos.
- Avisos de identificação desatualizada.
- Histórico de saúde.
- Benefícios relevantes.
- Comunicação de renovação.

Não criar gamificação que incentive uso desnecessário de medicamentos, tratamentos ou consultas.

Não enviar notificações excessivas.

---

## 57. ATRIBUIÇÃO E AQUISIÇÃO

Implemente captura segura de:

- utm_source.
- utm_medium.
- utm_campaign.
- utm_content.
- utm_term.
- Código de parceiro.
- Código de afiliado.
- Origem de ativação de tag.

Defina regras de atribuição documentadas.

Não utilizar fingerprinting invasivo.

Não armazenar informações pessoais em parâmetros de campanha.

Permita identificar quais canais geram:

- Cadastros.
- Ativações.
- Assinaturas.
- Vendas de tags.
- Resgates.

Integrações externas de publicidade deverão respeitar consentimento e configuração do administrador.

---

# FASE 8 — SEGURANÇA, PRIVACIDADE E INFRAESTRUTURA

## 58. SEGURANÇA DA APLICAÇÃO

Realize revisão baseada em boas práticas OWASP.

Verifique:

- Autenticação.
- Autorização.
- IDOR.
- XSS.
- CSRF.
- Injeção.
- SSRF.
- Upload de arquivos.
- Exposição de segredos.
- Controle de sessão.
- Rate limiting.
- Enumeração de usuários.
- Brute force.
- Escalada de privilégios.
- Webhooks.
- Redirecionamentos abertos.
- Configuração de cookies.
- Cabeçalhos de segurança.
- Dependências vulneráveis.

Utilize cookies seguros conforme o ambiente.

Implemente proteção contra requisições indevidas em operações autenticadas.

Valide titularidade de todos os registros acessados.

Não confie em userId, petId, planId ou partnerId enviados pelo cliente sem autorização no servidor.

Implemente limites de tentativas persistentes ou compartilhados quando necessário.

Não introduza vulnerabilidades para facilitar o desenvolvimento.

---

## 59. UPLOADS E ARMAZENAMENTO

Revise uploads de:

- Fotos de pets.
- Comprovantes de vacinação.
- Documentos.
- Imagens de produtos.
- Logotipos de parceiros.
- Imagens de conteúdo.

Valide:

- Tamanho.
- Tipo real do arquivo.
- Extensão.
- Nome.
- Caminho.
- Permissão.
- Titularidade.

Não permita path traversal.

Não permita execução de arquivos enviados.

Documentos privados não deverão ser acessíveis por URLs públicas previsíveis.

Remova metadados desnecessários de imagens quando apropriado.

Garanta persistência de arquivos após reinicializações e deploys.

---

## 60. LGPD E PRIVACIDADE

Implemente privacidade desde a concepção.

Permita ao usuário:

- Consultar seus dados.
- Atualizar seus dados.
- Exportar seus dados.
- Gerenciar consentimentos.
- Gerenciar informações públicas.
- Solicitar exclusão.
- Consultar sessões.
- Revogar sessões.

Endereço residencial e telefone deverão possuir controles explícitos de compartilhamento.

A localização de terceiros deverá depender de ação informada e voluntária.

Implemente política de retenção para:

- Avistamentos.
- Logs.
- Sessões.
- Eventos analíticos.
- Chamados.
- Backups.
- Documentos.

Preserve registros cuja retenção seja necessária por obrigação legítima aplicável.

Não utilize a exclusão de conta como mecanismo de apagamento indiscriminado de registros financeiros legalmente necessários.

Documente os fluxos de dados.

Não afirme conformidade jurídica integral sem revisão especializada.

---

## 61. PWA E SERVICE WORKER

Preserve a instalação como PWA.

Verifique:

- Manifesto.
- Ícones.
- Nome.
- Short name.
- Start URL.
- Scope.
- Theme color.
- Display.
- Service worker.
- Atualizações.
- Web Push.
- Experiência offline.

Não armazenar em cache indiscriminadamente:

- Páginas administrativas.
- Respostas autenticadas.
- Dados pessoais.
- Documentos privados.
- Coordenadas.
- Informações de pagamento.

Limpe caches sensíveis quando necessário.

Implemente atualização segura do service worker.

Garanta que usuários não permaneçam indefinidamente em versões antigas incompatíveis.

---

## 62. PREPARAÇÃO PARA NOVO DOMÍNIO

O domínio definitivo ainda não foi informado.

Não invente um domínio novo.

Centralize a configuração da URL pública.

Revise:

- SITE_URL ou equivalente.
- URLs canônicas.
- Links de recuperação.
- URLs de QR Codes.
- URLs NFC.
- Metadados.
- Sitemap.
- Robots.txt.
- Open Graph.
- Manifesto PWA.
- Service worker.
- Cookies.
- CORS, quando aplicável.
- Webhooks.
- Links de e-mail.
- Configuração Resend.
- Links de checkout.
- Configurações de notificações.

Crie um guia de migração:

docs/MIGRACAO-DE-DOMINIO.md

O guia deverá incluir:

1. Configuração DNS.
2. HTTPS.
3. Configuração do servidor.
4. Configuração de ambiente.
5. Atualização de integrações.
6. Verificação de e-mails.
7. Atualização de URLs canônicas.
8. Redirecionamentos.
9. Validação dos QR Codes antigos.
10. Validação dos links NFC antigos.
11. Validação do PWA.
12. Reativação de notificações quando necessária.
13. Estratégia de rollback.

Preserve o domínio provisório como redirecionador dos links antigos enquanto houver identificações emitidas que dependam dele.

Não redirecione webhooks de maneira indiscriminada.

Atualize os endpoints diretamente nos provedores quando necessário.

Reconheça que sessões, permissões de localização, instalações PWA e inscrições push podem depender da origem.

---

## 63. SEO TÉCNICO

Implemente ou preserve:

- Metadados.
- Títulos.
- Descrições.
- Canonical.
- Sitemap.
- Robots.txt.
- Open Graph.
- Dados estruturados válidos.
- Imagens otimizadas.
- URLs semânticas.
- Performance.
- Acessibilidade.

Não indexar:

- Painel administrativo.
- Área autenticada.
- Páginas de conta.
- Tokens privados.
- Documentos.
- Informações pessoais.
- Perfis de recuperação quando houver risco de exposição de dados.

Utilize noindex e controles adequados.

Não considere robots.txt um mecanismo de segurança.

---

## 64. PERFORMANCE E ACESSIBILIDADE

Otimize:

- Carregamento inicial.
- JavaScript enviado ao cliente.
- Imagens.
- Fontes.
- Consultas ao banco.
- Paginação.
- Componentes pesados.
- Renderização.
- Cache público apropriado.
- Carregamento de gráficos.
- Tabelas administrativas.

Evite consultas N+1.

Utilize carregamento sob demanda quando adequado.

Garanta:

- Navegação por teclado.
- Contraste.
- Labels.
- Foco visível.
- Mensagens acessíveis.
- Diálogos acessíveis.
- Áreas de toque adequadas.
- Responsividade.

Teste resoluções mobile a partir de 320 pixels.

Não sacrifique segurança para melhorar pontuações de performance.

---

# FASE 9 — MODELOS DE DADOS E APIs

## 65. NOVAS ENTIDADES A AVALIAR

Considere a necessidade de:

### Comercial

- Plan.
- PlanPrice.
- Feature.
- PlanFeature.
- UserSubscription.
- SubscriptionHistory.
- BillingProductMapping.

### Tags

- Tag.
- TagBatch.
- TagActivation.
- TagAssignment.
- TagEvent.

### Produtos

- Product.
- ProductVariant.
- InventoryMovement.
- Order.
- OrderItem.

### Parceiros

- Partner.
- PartnerCategory.
- PartnerBenefit.
- BenefitRedemption.
- Referral.

### Comunicação

- NotificationLog.
- NotificationPreference.
- EmailTemplate.

### Conteúdo

- Content.
- ContentCategory.

### Administração

- AdminUser.
- AdminRole.
- AdminPermission.
- AdminSession.

### Analytics

- AnalyticsEvent.
- AcquisitionAttribution.

### Suporte

- SupportTicket.
- SupportMessage.

Não crie todas as entidades automaticamente.

Primeiro avalie as relações existentes e a real necessidade de cada modelo.

Evite duplicidade de fontes de verdade.

Documente o esquema final em:

docs/DATA-MODEL.md

Inclua relações, índices, regras de exclusão e responsabilidades.

---

## 66. ORGANIZAÇÃO DAS APIs

Avalie rotas equivalentes a:

### Públicas

- /api/public/plans
- /api/public/site
- /api/public/partners
- /api/public/tags/[token]

### Autenticação

- /api/auth/register
- /api/auth/verify
- /api/auth/login
- /api/auth/logout
- /api/auth/recovery

### Tutor

- /api/account
- /api/account/plan
- /api/account/subscription
- /api/account/preferences
- /api/account/export
- /api/pets
- /api/pets/[id]
- /api/tags
- /api/tags/activate
- /api/benefits
- /api/benefits/redeem
- /api/support

### Administração

- /api/admin/dashboard
- /api/admin/analytics
- /api/admin/users
- /api/admin/pets
- /api/admin/plans
- /api/admin/subscriptions
- /api/admin/finance
- /api/admin/tags
- /api/admin/tag-batches
- /api/admin/products
- /api/admin/orders
- /api/admin/partners
- /api/admin/benefits
- /api/admin/notifications
- /api/admin/content
- /api/admin/support
- /api/admin/settings
- /api/admin/security
- /api/admin/audit

Preserve rotas existentes sempre que possível.

Esses caminhos são referências, não uma obrigação de renomear APIs funcionais.

Todas as rotas deverão possuir validação e autorização apropriadas.

Documente contratos, erros e permissões em:

docs/API.md

---

# FASE 10 — TESTES E CRITÉRIOS DE ACEITAÇÃO

## 67. TESTES OBRIGATÓRIOS

Preserve os testes existentes.

Amplie a cobertura para:

### Autenticação

- Cadastro gratuito.
- Verificação de e-mail.
- Login.
- Recuperação.
- Sessão expirada.
- Revogação.
- Limite de tentativas.

### Planos

- Acesso gratuito.
- Limite de pets.
- Permissões premium.
- Upgrade.
- Downgrade.
- Expiração.
- Preservação de dados.
- Versionamento de preços.

### Pagamentos

- Webhook válido.
- Webhook inválido.
- Evento duplicado.
- Evento fora de ordem.
- Renovação.
- Cancelamento.
- Reembolso.
- Chargeback.
- Mapeamento de plano.

### Pets

- Cadastro.
- Edição.
- Titularidade.
- Acesso compartilhado.
- QR Code antigo.
- Perfil público.
- Modo perdido.
- Localização autorizada.
- Localização negada.
- Avistamento duplicado.

### Tags

- Geração de lote.
- Token único.
- Ativação.
- Ativação simultânea.
- Código inválido.
- Vinculação.
- Bloqueio.
- Substituição.
- Transferência autorizada.

### Parceiros e benefícios

- Cadastro.
- Elegibilidade.
- Resgate.
- Expiração.
- Limite de utilização.
- Isolamento de dados.

### Administração

- Login.
- Autorização.
- Permissões por perfil.
- Auditoria.
- Alteração de planos.
- Gestão de usuários.
- Acesso indevido.
- Paginação.
- Filtros.

### Infraestrutura

- Backup.
- Restauração em ambiente isolado.
- Migração.
- Cron.
- Notificações.
- PWA.
- Compatibilidade mobile.
- Mudança de domínio em ambiente de teste.

---

## 68. COMANDOS DE VALIDAÇÃO

Respeite os comandos documentados no repositório.

Execute, quando aplicável:

- npm ci
- npm run db:generate
- npx tsc --noEmit
- npm test
- npm run build

Utilize npm run db:push somente em ambiente de desenvolvimento apropriado e conforme a estratégia de migração.

Revise o script npm test para garantir que novos testes sejam efetivamente executados.

Adicione testes de integração e testes end-to-end para os fluxos críticos, utilizando ferramentas compatíveis com o projeto.

Caso algum comando falhe:

- Investigue.
- Documente.
- Corrija quando possível.
- Execute novamente.

Não ignore falhas de compilação.

Não desative verificações de TypeScript para concluir artificialmente a implementação.

Não substitua testes reais por resultados simulados.

---

## 69. CRITÉRIOS GERAIS DE ACEITAÇÃO

A versão 2.0 somente poderá ser considerada pronta para lançamento quando:

1. Usuários existentes continuarem acessando suas contas.
2. Dados existentes estiverem preservados.
3. QR Codes antigos continuarem funcionando.
4. Links NFC antigos continuarem funcionando.
5. Novos usuários conseguirem cadastrar-se gratuitamente.
6. O plano gratuito funcionar sem pagamento.
7. Limites forem aplicados no servidor.
8. Planos puderem ser gerenciados administrativamente.
9. Preços forem exibidos de forma consistente.
10. Assinaturas existentes forem preservadas.
11. Webhooks forem validados e idempotentes.
12. Upgrade funcionar após confirmação confiável.
13. Downgrade não apagar dados.
14. Recursos essenciais de recuperação permanecerem acessíveis.
15. Geolocalização depender de autorização.
16. Coordenadas não forem expostas indevidamente.
17. Painel administrativo estiver responsivo.
18. Permissões administrativas forem aplicadas no servidor.
19. Indicadores utilizarem dados reais.
20. Tags possuírem ativação segura.
21. Parceiros possuírem isolamento adequado.
22. Benefícios respeitarem elegibilidade.
23. Documentos privados estiverem protegidos.
24. Notificações respeitarem preferências.
25. Backups estiverem documentados e testados.
26. PWA continuar funcional.
27. Landing page apresentar a nova oferta.
28. Recursos indisponíveis não forem anunciados.
29. Não existirem vulnerabilidades críticas conhecidas sem tratamento.
30. Testes e build forem aprovados.

Os módulos de fases posteriores poderão permanecer desabilitados no lançamento inicial, desde que não sejam anunciados como disponíveis.

---

# FASE 11 — DOCUMENTAÇÃO E ENTREGA

## 70. DOCUMENTAÇÃO OBRIGATÓRIA

Atualize:

- README.md.
- AGENTS.md.
- .env.example.

Crie ou atualize:

- docs/CLUBE-NO-PET-2.0-DIAGNOSTICO.md
- docs/CLUBE-NO-PET-2.0-ROADMAP.md
- docs/ARCHITECTURE.md
- docs/DATA-MODEL.md
- docs/API.md
- docs/PLANS-AND-PERMISSIONS.md
- docs/ADMIN-GUIDE.md
- docs/BILLING.md
- docs/TAGS.md
- docs/PARTNERS.md
- docs/SECURITY.md
- docs/PRIVACY.md
- docs/BACKUP-RESTORE.md
- docs/MIGRACAO-DE-DOMINIO.md
- docs/DEPLOYMENT.md
- docs/TESTING.md
- docs/CHANGELOG.md
- docs/IMPLEMENTATION-STATUS.md

Não duplique documentos existentes quando for melhor atualizá-los.

Toda documentação deverá estar em português do Brasil, salvo nomes técnicos e convenções do código.

---

## 71. GUIA DE IMPLANTAÇÃO

Documente:

- Requisitos do servidor.
- Dependências.
- Variáveis de ambiente.
- Configuração do banco.
- Persistência.
- Build.
- Inicialização.
- Reverse proxy.
- HTTPS.
- Cron.
- Webhooks.
- Notificações.
- E-mails.
- Backups.
- Monitoramento.
- Migrações.
- Rollback.

Preserve a estratégia de hospedagem atual quando adequada.

Não migre automaticamente a infraestrutura para outro provedor.

Não execute deploy de produção sem autorização explícita.

---

## 72. ORDEM DE PRIORIDADE

### P0 — Lançamento comercial

- Diagnóstico.
- Backup.
- Segurança essencial.
- Cadastro gratuito.
- Planos dinâmicos.
- Permissões.
- Integração Hotmart.
- Preservação de assinaturas.
- Dashboard administrativo.
- Gestão de usuários.
- Gestão de pets.
- Gestão de planos.
- Gestão de assinaturas.
- Landing page.
- Área do tutor.
- Validação da localização.
- Privacidade.
- PWA.
- Testes.

### P1 — Expansão comercial

- Gestão de tags.
- Lotes.
- Ativação.
- Produtos.
- Pedidos.
- Parceiros.
- Benefícios.
- Gestão compartilhada.
- Cartaz de pet perdido.
- Analytics avançado.

### P2 — Crescimento e retenção

- WhatsApp oficial.
- Suporte avançado.
- Afiliados.
- Automação de comunicação.
- Área de parceiros.
- Relatórios comerciais avançados.
- Conteúdos administráveis.

### P3 — Evoluções futuras

- PostgreSQL, quando justificado.
- Novos provedores de pagamento.
- Aplicativos nativos.
- Digitalização de vacinas com IA.
- Controle avançado de despesas.
- Integrações com clínicas.
- Outros serviços comerciais.

Não implementar P3 automaticamente.

Documente as oportunidades e dependências.

---

## 73. CONTROLE DE PROGRESSO

Mantenha docs/IMPLEMENTATION-STATUS.md atualizado.

Para cada funcionalidade, registre:

- Identificador.
- Nome.
- Fase.
- Prioridade.
- Status.
- Dependências.
- Arquivos afetados.
- Testes.
- Pendências.
- Riscos.

Status permitidos:

- Não iniciado.
- Em análise.
- Em implementação.
- Em testes.
- Concluído.
- Bloqueado.
- Aguardando configuração externa.
- Adiado.

Não marque como concluído um recurso que dependa de integração externa ainda não configurada.

Ao terminar cada fase, apresente:

1. Resumo.
2. Funcionalidades implementadas.
3. Funcionalidades preservadas.
4. Arquivos alterados.
5. Alterações no banco.
6. Testes executados.
7. Resultados.
8. Problemas identificados.
9. Pendências.
10. Próxima fase.

---

## 74. REGRAS DE AUTONOMIA DO AGENTE

Você está autorizado a:

- Ler o repositório.
- Analisar código.
- Criar branch de desenvolvimento.
- Criar arquivos.
- Editar arquivos.
- Implementar funcionalidades.
- Refatorar código de forma justificada.
- Criar testes.
- Executar testes locais.
- Atualizar documentação.
- Preparar migrações.
- Trabalhar com banco de desenvolvimento.
- Realizar commits locais coerentes.

Você deverá solicitar autorização antes de:

- Excluir dados de produção.
- Executar migrações em produção.
- Alterar credenciais externas.
- Criar cobranças reais.
- Alterar ofertas externas de pagamento.
- Enviar mensagens reais em massa.
- Publicar a aplicação em produção.
- Fazer merge na branch principal.
- Alterar domínio ou DNS.
- Contratar serviços pagos.
- Realizar mudanças irreversíveis.

Não interrompa a execução por dúvidas menores que possam ser resolvidas com boas práticas e decisões reversíveis.

Documente decisões arquiteturais relevantes.

Quando uma decisão afetar segurança, dados existentes, custos, contratos ou arquitetura irreversível, apresente as opções e solicite aprovação.

---

## 75. ENTREGA FINAL

Ao concluir o escopo autorizado, entregue um relatório contendo:

- Resumo executivo.
- Arquitetura final.
- Funcionalidades implementadas.
- Funcionalidades preservadas.
- Novas rotas.
- Novos modelos.
- Alterações em modelos existentes.
- Módulos administrativos.
- Regras comerciais.
- Integrações.
- Segurança.
- Testes executados.
- Resultados dos testes.
- Resultado do build.
- Procedimento de migração.
- Procedimento de implantação.
- Procedimento de rollback.
- Configurações externas necessárias.
- Funcionalidades adiadas.
- Limitações conhecidas.
- Riscos remanescentes.

Não declare o sistema pronto para produção se existirem falhas críticas, migrações não testadas ou integrações essenciais sem validação.

---

## 76. INSTRUÇÃO FINAL DE EXECUÇÃO

Comece agora pela leitura integral do repositório.

Compare a arquitetura real com este documento.

Identifique o que já existe, o que precisa ser evoluído e o que precisa ser criado.

Execute os testes existentes para estabelecer uma linha de base.

Crie o diagnóstico técnico e o roadmap.

Em seguida, implemente as fases autorizadas de forma incremental, priorizando P0.

Não reconstrua o projeto do zero.

Não crie funcionalidades duplicadas.

Não remova funcionalidades existentes.

Não apague dados.

Não comprometa QR Codes e links NFC já emitidos.

Não substitua funcionalidades reais por mocks.

Não anuncie recursos indisponíveis.

Utilize a estrutura existente como base para transformar o Clube Nó Pet em uma plataforma SaaS segura, administrável, comercialmente competitiva e preparada para crescimento.

O resultado esperado é o Clube Nó Pet 2.0: um ecossistema integrado de identificação digital, proteção animal, saúde, produtos inteligentes e benefícios para tutores de cães e gatos.