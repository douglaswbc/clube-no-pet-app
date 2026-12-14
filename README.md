# Clube Nó Pet

Aplicativo web do Ateliê Nó Pet para cadastrar pets e organizar os cuidados do dia a dia. A raiz `/` apresenta a página de vendas da assinatura; a área de membros fica em `/app` e o acesso em `/login`. O primeiro acesso usa uma assinatura vigente da Hotmart, um código individual enviado ao e-mail da compra e uma senha pessoal.

- **RG Pet** — cadastro, cartão de identificação do pet e tutores.
- **Saúde** — checklist de cuidados e lembretes recorrentes com notificações push opcionais.
- **Passeio** — guia de preparação e segurança para passeios.
- **Petiscos** — receitas e lista de favoritos.
- **Conta** — senha pessoal, exportação de dados, sessões ativas, renovação da assinatura e exclusão da conta.

O projeto usa Next.js com App Router, React, TypeScript, Tailwind CSS e Prisma ORM com SQLite.

## Desenvolvimento local

Use Node.js com npm. As versões instaladas de Next.js e Prisma ORM exigem no mínimo Node.js 20.19. Prefira Node.js 22 ou superior para desenvolvimento. O SQLite usa um arquivo local e dispensa um servidor de banco de dados.

Na raiz do projeto, execute:

```powershell
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Edite o `.env` antes de iniciar. Para gerar um segredo, execute `node -p "require('node:crypto').randomBytes(32).toString('hex')"`. Gere um valor distinto para cada variável de segredo.

| Variável | Uso |
| --- | --- |
| `DATABASE_URL` | Conexão SQLite. `file:./prisma/dev.db` aponta para `prisma/dev.db`. |
| `FREEMIUM_PREVIEW_ENABLED` | Liberação experimental de servidor. O padrão `false` mantém o cadastro gratuito e a consulta ao catálogo novo indisponíveis. Use `true` em ambiente de validação. |
| `JWT_SECRET` | Segredo usado nos tokens de sessão e na geração dos códigos de e-mail. Em produção o app exige pelo menos 32 caracteres e não inicia sem ele. |
| `ADMIN_EMAIL` e `ADMIN_PASSWORD` | Login exclusivo do painel `/admin`. |
| `ADMIN_SESSION_SECRET` | Segredo independente para a sessão administrativa. |
| `ADMIN_LEGACY_LOGIN_ENABLED` | `true` preserva o login administrativo de ambiente durante a transição. Use `false` somente após validar contas individuais, TOTP e recuperação. O segredo administrativo também protege a cifra dos fatores TOTP. |
| `ALERT_EMAIL` | Destino dos avisos de falha nos lembretes. O painel administrativo tem prioridade; vazio usa `ADMIN_EMAIL`. |
| `ERROR_WEBHOOK_URL` | Webhook opcional que recebe os erros de servidor em JSON. |
| `HOTMART_HOTTOK` | Token da aba **Autenticação** do webhook da Hotmart. |
| `HOTMART_PRODUCT_ID` | ID numérico do produto de assinatura do Clube na Hotmart. |
| `HOTMART_ALLOW_TRIAL` | Use `true` somente se a oferta for teste grátis com compra de valor zero. |
| `RESEND_API_KEY` | Chave do servidor com permissão de envio no Resend. |
| `RESEND_FROM_EMAIL` | Remetente em domínio verificado, por exemplo `Clube Nó Pet <acesso@seudominio.com.br>`. |
| `REQUIRE_PAID_SUBSCRIPTION` | Use `true` para exigir assinatura vigente também dos cadastros sem vínculo de cobrança. O painel administrativo tem prioridade. |
| `NEXT_PUBLIC_STORE_URL` | Fallback do endereço da loja exibido no rodapé. O painel administrativo tem prioridade. |
| `NEXT_PUBLIC_SITE_URL` | Fallback do endereço público do site, usado em metadados, `robots.txt` e `sitemap.xml`. O painel administrativo tem prioridade e a alteração vale sem novo build. |
| `NEXT_PUBLIC_CHECKOUT_URL` | Link genérico de checkout da Hotmart, usado como fallback dos botões de compra. Vazio usa `SUBSCRIPTION_RENEWAL_URL` e, por último, `NEXT_PUBLIC_STORE_URL`. |
| `NEXT_PUBLIC_CHECKOUT_MONTHLY_URL` | Checkout do plano mensal. O painel administrativo tem prioridade sobre esta variável. |
| `NEXT_PUBLIC_CHECKOUT_ANNUAL_URL` | Checkout do plano anual. O painel administrativo tem prioridade; vazio usa o link do mensal. |
| `NEXT_PUBLIC_AFFILIATE_URL` | Link do programa de afiliados. O painel administrativo tem prioridade; vazio esconde a chamada de afiliados. |
| `SUBSCRIPTION_RENEWAL_URL` | URL HTTPS do checkout ou portal de renovação que abre na aba Conta. Vazio usa `NEXT_PUBLIC_CHECKOUT_MONTHLY_URL` e `NEXT_PUBLIC_CHECKOUT_URL`. |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Fallback da chave pública para ativar notificações no navegador. O painel administrativo tem prioridade. |
| `VAPID_PRIVATE_KEY` | Chave privada para envio de notificações pelo servidor. Permanece exclusivamente no servidor. |
| `VAPID_SUBJECT` | Fallback do contato do remetente, por exemplo `mailto:contato@atelienopet.com.br`. O painel administrativo tem prioridade. |
| `VACCINATION_UPLOAD_DIR` | Pasta dos anexos de vacinas. Vazio usa `prisma/uploads/vaccinations`. Em produção, aponte para um volume persistente fora do diretório do build. |
| `BACKUP_DIR` | Pasta das cópias do banco e dos anexos. Padrão: `backups`. |
| `BACKUP_RETENTION_DAYS` | Idade máxima das cópias mantidas pelo script de backup. Padrão: `14` dias. |
| `BACKUP_INCLUDE_UPLOADS` | Use `false` para copiar apenas o banco. Padrão: `true`. |
| `CRON_SECRET` | Segredo exigido pelas rotas de cron (lembretes, retenção e expurgo). |
| `SIGHTING_RETENTION_DAYS` | Fallback dos dias de retenção dos acessos e avistamentos do QR Code. O painel administrativo tem prioridade. Padrão: `365`. |
| `ATTRIBUTION_RETENTION_DAYS` | Fallback dos dias de retenção das origens de aquisição (UTMs e código de indicação). O painel administrativo tem prioridade. Padrão: `730`. |
| `WHATSAPP_ENABLED` | Use `true` para permitir envio pela API oficial da Meta. Sem isso, o canal fica apenas registrado como preferência do tutor. |
| `WHATSAPP_ACCESS_TOKEN` | Token da WhatsApp Business Platform. Segredo exclusivo do servidor, nunca gravado no banco. |
| `WHATSAPP_PHONE_NUMBER_ID` | ID do número de telefone na WhatsApp Business Platform. |
| `WHATSAPP_API_VERSION` | Versão da API da Meta usada nas chamadas. Padrão: `v21.0`. |
| `WHATSAPP_API_URL` | Opcional; substitui a URL base da API oficial apenas em homologação controlada. Vazio usa o endereço oficial da Meta. |
| `WHATSAPP_COST_CENTS` | Fallback do custo estimado por mensagem de WhatsApp, em centavos. O painel administrativo tem prioridade. |
| `WHATSAPP_MONTHLY_BUDGET_CENTS` | Fallback do orçamento mensal de WhatsApp, em centavos. O painel administrativo tem prioridade; `0` significa sem limite. |

As configurações operacionais que mudam com frequência — URL pública do site, URL da loja, e-mail de alertas, exigência de assinatura, retenção de localizações, chave pública e assunto VAPID — podem ser definidas em **Admin → Documentos legais e oferta → Configurações do sistema**. Elas são lidas do banco a cada requisição e passam a valer imediatamente, sem novo build na VPS. As variáveis de ambiente acima continuam como fallback para instalações existentes. Segredos como `JWT_SECRET`, `VAPID_PRIVATE_KEY`, `ADMIN_PASSWORD`, `CRON_SECRET` e `DATABASE_URL` permanecem apenas no ambiente do servidor.

Inicialize o banco e inicie o servidor:

```powershell
npm run db:push
npm run db:backfill-tutors
npm run dev
```

O comando `db:backfill-tutors` é idempotente e cria o tutor principal dos pets cadastrados antes da atualização, usando nome, e-mail e telefone de emergência da conta. Execute-o uma vez após `db:push` em bancos que já tenham pets. Faça backup antes de aplicar mudanças de esquema em um banco com dados importantes.

O Prisma ORM 7 lê a conexão do `prisma.config.ts` e não carrega o `.env` automaticamente. Os comandos do Prisma usam o `dotenv` nesse arquivo, e o Next.js carrega as variáveis do `.env` em tempo de execução.

Abra [http://localhost:3000](http://localhost:3000) para ver a página de vendas. Em `/login`, escolha **Primeiro acesso** e informe o e-mail da compra, o código individual e a nova senha. O cadastro é liberado para assinaturas vigentes. Depois de entrar, a área de membros fica em `/app`.

Para contas antigas sem senha, o titular pode usar **Esqueci minha senha**. Como alternativa, confirme a identidade do titular e emita um código individual com `npm run account:setup-code -- email@exemplo.com`, apontando para o banco usado pela aplicação. O titular pode usar esse código na tela de recuperação. O código de migração é de uso único e vale 24 horas.

## Administração e assinaturas

Para validar o catálogo da versão 2, siga o [guia de planos e permissões](docs/PLANS-AND-PERMISSIONS.md) e o [procedimento de cobrança](docs/BILLING.md). A migração `20261211_freemium_offers` complementa a migração inicial com os códigos de oferta e o vínculo dos eventos ao histórico de assinatura.

Abra `/admin` e use o e-mail e a senha administrativos do ambiente. O painel tem menu lateral responsivo e rotas próprias para visão geral, usuários, pets, assinaturas, planos, tags, produtos, parceiros, benefícios, campanhas, notificações, e-mails, documentos, integrações, monitoramento e auditoria. Consulte o [guia administrativo](docs/ADMIN.md) para as operações disponíveis, a metodologia dos indicadores e as pendências da Fase 3. O esquema de dados está em [docs/DATA-MODEL.md](docs/DATA-MODEL.md) e os contratos das rotas em [docs/API.md](docs/API.md).

**Parceiros e benefícios:** em `/admin/parceiros`, cadastre o parceiro, o código de indicação e o vínculo com lotes de tags; o botão **Relatório** mostra apenas contagens agregadas (cadastros atribuídos, origens, campanhas, resgates e tags) e **Baixar QR** gera o QR Code do link `/cadastro?ref=...`. Em `/admin/beneficios`, cadastre as ofertas e acompanhe os resgates. O tutor vê as ofertas na aba **Benefícios** e confirma o resgate antes de receber o código. Em `/admin/campanhas`, crie campanhas por `utm_campaign` e acompanhe os cadastros atribuídos. Nenhuma dessas telas entrega nome, e-mail, telefone ou localização de tutor ao parceiro. As regras de atribuição estão em [docs/ATRIBUICAO.md](docs/ATRIBUICAO.md).

**Notificações:** o envio é centralizado em `dispatchNotification`: push, e-mail transacional, avisos internos e WhatsApp oficial compartilham preferências, histórico, deduplicação, limite diário e orçamento de WhatsApp. Na aba **Conta**, o tutor escolhe categoria e canal, registra o consentimento de WhatsApp e pode remover o telefone. Avisos de segurança e essenciais são sempre ativos; marketing é opt-in; canais sem provedor configurado ficam salvos como preferência, mas não são enviados. Em **Admin → Notificações**, consulte o histórico com filtros, reprocesse falhas e execute a rotina de retenção; envios em massa exigem segmento com opt-in e confirmação. Em **Admin → E-mails**, edite modelos em texto simples, valide as variáveis permitidas, pré-visualize e envie um teste. Os limites de segurança e LGPD estão em [docs/SEGURANCA-E-LGPD.md](docs/SEGURANCA-E-LGPD.md).

Em **Usuários → Detalhes**, alterações de acesso e encerramento de sessões exigem justificativa e confirmação. As configurações operacionais continuam em **Documentos legais e oferta → Configurações do sistema**. A tela **Integrações** mostra os parâmetros presentes, e **Monitoramento e backups** permite consultar execuções e o inventário local de cópias.

O login administrativo limita tentativas por IP e por e-mail e registra entrada, saída e ações sensíveis na auditoria. Os limites de autenticação são persistidos no banco (`RateLimitBucket`) e sobrevivem a reinícios; sem banco acessível, há fallback em memória. Cadastros sem assinatura vinculada mantêm o acesso existente por padrão. Uma suspensão permite que o titular abra a aba **Conta** para renovar a assinatura e gerenciar seus dados. Após atualizar o código, execute `npm run db:push` para criar as tabelas de auditoria e de execuções de lembretes.

Para conceder acesso sem cobrança, use **Usuários → Cadastrar sem assinatura** e informe o nome e o e-mail do tutor. Entregue o código de 8 caracteres ao titular. Ele deve abrir **Primeiro acesso → Recebi um código do administrador**, informar o mesmo e-mail e usar o código para criar a senha. O código vale 24 horas. Enquanto a conta estiver sem senha, **Gerar novo código** permite substituir o anterior. Use **Suspender acesso** para encerrar o acesso ou **Automático** para voltar às regras de assinatura configuradas.

### Hotmart

1. Crie os produtos de assinatura recorrente do Clube na Hotmart: um plano mensal e um plano anual. Preencha `HOTMART_PRODUCT_ID` com o ID numérico do produto, que a Hotmart envia em `data.product.id`. Cadastre os links HTTPS de cada plano no painel `/admin`, em **Documentos legais e oferta**, ou use `NEXT_PUBLIC_CHECKOUT_MONTHLY_URL` e `NEXT_PUBLIC_CHECKOUT_ANNUAL_URL`. Deixe `SUBSCRIPTION_RENEWAL_URL` com o link do portal de renovação usado na aba **Conta**.
2. Na Hotmart, abra **Ferramentas → Webhook (API e notificações)**. Copie o Hottok da aba **Autenticação** para `HOTMART_HOTTOK` e reinicie o aplicativo para carregar a configuração.
3. Em **Cadastrar Webhook**, escolha o produto do Clube, a versão **2.0.0** e a URL pública HTTPS que aparece no painel `/admin`, no formato `https://seu-dominio/api/webhooks/hotmart`. Selecione **Compra aprovada**, **Compra reembolsada**, **Chargeback** e **Cancelamento de assinatura**.
4. Envie uma notificação de teste e confira a resposta na aba **Histórico** da Hotmart. O app responde `ignored` para testes com outro ID de produto ou compras avulsas. Confirme o fluxo com um evento de assinatura do produto configurado e verifique o vínculo no painel do Clube antes de habilitar `REQUIRE_PAID_SUBSCRIPTION`.

A compra aprovada e cada renovação atualizam o período de acesso até a data da próxima cobrança informada pela Hotmart. Um cancelamento mantém o período já pago. Reembolso ou chargeback da cobrança vigente revogam esse período. O e-mail da compra vincula a assinatura à conta no Clube. Se os endereços forem diferentes, ajuste o vínculo em **Assinaturas** no painel.

Se a oferta for um teste grátis, a Hotmart envia a compra aprovada com valor zero. Por padrão o app ignora esse evento para não liberar acesso sem pagamento. Para aceitar o teste, configure `HOTMART_ALLOW_TRIAL="true"` depois de confirmar que o evento traz `date_next_charge` com a data da primeira cobrança.

[Configuração de webhook na Hotmart](https://suportehotmart.zendesk.com/hc/pt-br/articles/360001491352-Como-configurar-a-API-do-meu-produto-usando-o-Webhook-Postback)

### E-mails de acesso e recuperação

Verifique o domínio do remetente no Resend e preencha `RESEND_API_KEY`, `RESEND_FROM_EMAIL` e `JWT_SECRET` no ambiente do aplicativo. Aplique a atualização aditiva do Prisma com `npm run db:push` e reinicie o servidor. [Domínios verificados do Resend](https://resend.com/docs/dashboard/domains/introduction)

Quando a Hotmart aprova a compra de um novo assinante, o app envia um código de primeiro acesso ao e-mail da compra. Ele vale 24 horas. O comprador também pode solicitar um novo código na tela **Primeiro acesso**. A recuperação usa um código de 15 minutos, e a alteração da senha encerra as sessões anteriores. Cada código pode ser usado uma vez.

Antes de abrir as vendas, confirme a entrega de e-mail ponta a ponta:

1. Verifique o domínio no Resend e publique os registros **SPF**, **DKIM** e **DMARC** indicados por ele.
2. Envie um teste em **Admin → E-mails** e confira a caixa de entrada, o spam e o remetente exibido.
3. Repita o teste para Gmail, Outlook/Hotmail e um e-mail corporativo, que costumam ter filtros diferentes.
4. Faça uma compra real de baixo valor e confirme que o código chega antes de depender do fluxo em produção.

Se o código cair em spam, o comprador acabou de pagar e não consegue entrar; isso costuma virar reembolso ou chargeback. Monitore também as notificações de bounce no painel do Resend.

No **RG Pet**, o endereço residencial é opcional. Ao digitar oito dígitos no CEP, o aplicativo consulta o [ViaCEP](https://viacep.com.br/) e preenche logradouro, bairro, cidade e UF. Os campos podem ser editados manualmente. Ao sair de um formulário com alterações não salvas, o app pede confirmação antes de trocar de aba.

O app inclui um `robots.txt` que libera as páginas públicas e bloqueia `/admin` e `/api/`. A página pública de recuperação do pet continua acessível pelo link do QR Code.

Em **Identificação por QR Code**, o tutor pode ativar uma página pública do pet e escolher se o endereço cadastrado deve aparecer nela. O código faz parte do RG exportado em PNG. Use o app no endereço público onde ele ficará hospedado antes de gerar o PNG para que a leitura funcione fora da sua rede. Ao desativar o QR Code, o link anterior expira.

### Acessos e localizações compartilhadas

Cada abertura real da página pública do QR Code registra um acesso com data e horário. A página ganhou a seção **Encontrou este pet?**, que explica a finalidade e só pede a localização depois de um toque em **Enviar minha localização ao tutor**. O navegador pede a permissão nativa, usa `navigator.geolocation.getCurrentPosition()` e envia latitude, longitude e precisão ao servidor. Quem encontrou o pet também pode informar um endereço ou ponto de referência sem compartilhar coordenadas. Em caso de permissão negada, localização indisponível, tempo esgotado, navegador incompatível ou falha de conexão, a página mostra uma mensagem clara, permite tentar novamente e mantém os contatos do tutor visíveis.

O visitante não precisa de conta, instalação ou login. Nenhum nome, telefone, e-mail ou identificador de dispositivo do visitante é armazenado. A localização compartilhada aparece apenas para os tutores autenticados, nunca na página pública, e é diferente do endereço residencial cadastrado no RG Pet.

No **RG Pet**, a aba **Localizações** mostra o total de acessos, o total de localizações compartilhadas, o último acesso, a última localização e o indicador do modo pet perdido. O histórico é paginado, diferencia acesso, localização compartilhada e localização manual, abre cada coordenada no Google Maps e permite confirmar um avistamento como último local visto ou excluir o registro. A confirmação é sempre uma ação explícita do tutor e não altera os campos automaticamente.

Os avisos reutilizam as notificações Web Push já configuradas. Localizações compartilhadas são notificadas por padrão; avisos de simples acessos são opcionais e ficam desligados. Com o modo pet perdido ativo, a mensagem passa a ser **Possível avistamento de [nome do pet]!**. Uma falha no envio não desfaz o registro da localização. A preferência fica na própria aba **Localizações** e o toque na notificação abre a seção do pet correspondente.

Os QR Codes já emitidos continuam válidos. Como o mesmo endereço pode ser aberto por link compartilhado, NFC ou digitação, o acesso não é classificado como leitura comprovada do QR Code. Para etiquetas NFC novas, o link pode incluir `?origem=nfc`; para QR Codes impressos sem esse parâmetro, a origem fica registrada como link público. Registros de acesso e avistamentos são removidos junto com o pet e pela rotina `npm run db:prune` após o prazo de retenção configurado em **Admin → Documentos legais e oferta** (ou `SIGHTING_RETENTION_DAYS` como fallback). A estrutura `PetSighting` permite adicionar fontes futuras, como rastreadores GPS físicos, sem alterar o fluxo atual.


Para uma placa de identificação, baixe o QR Code avulso em **PNG** ou **SVG**. Para NFC, copie o link público e grave-o como URL na etiqueta. O tutor pode compartilhar o nome e o telefone de emergência. Na página pública, **Abrir no mapa** envia ao Google Maps os campos necessários para buscar o endereço publicado.

### Tutores e ficha de saúde

No formulário do **RG Pet**, o tutor principal já vem preenchido com os dados da conta. Use **Adicionar tutor** para incluir familiares ou cuidadores, com nome, telefone, e-mail opcional, papel e a opção de exibir o contato na página pública — desmarcada por padrão. O tutor principal é sincronizado com o telefone de emergência do RG. A página do QR Code mostra apenas nome e telefone dos tutores marcados para compartilhar; e-mails nunca são publicados. A ficha de emergência, as vacinas e as observações também só aparecem na página pública se o tutor ativar cada bloco em **Identidade Digital Pet**.

O RG pode ser baixado em **PNG**, impresso ou salvo em **PDF** pela caixa de impressão do navegador e compartilhado pelo menu do sistema ou pela cópia do link público.

O RG do pet organiza o conteúdo em abas horizontais: **RG** (cartão, próximo cuidado e ações), **Emergência**, **Vacinas**, **Peso**, **Identificação** (QR Code, modo pet perdido e endereço) e **Localizações** (acessos e avistamentos). As abas podem ser percorridas pelo teclado com as setas, Home e End. Os registros de saúde ficam em:

- **Ficha de emergência** — veterinário, clínica, telefone, microchip, tipo sanguíneo, alergias e plano de saúde. Os dados essenciais também aparecem na página pública do QR Code.
- **Carteira de vacinas** — histórico com data aplicada, próxima dose, veterinário, observações e anexo opcional em PDF ou imagem (até 5 MB).
- **Evolução de peso** — registros com data, peso em kg, observação, gráfico das últimas medições e variação desde o primeiro registro.

### Lembretes recorrentes e calendário

Na aba **Saúde**, os lembretes podem repetir a cada dia, semana, mês ou ano. Ao marcar um lembrete recorrente como concluído, o app cria automaticamente a próxima ocorrência. Cada lembrete pode ser exportado em `.ics` ou aberto no Google Agenda, e o calendário mensal destaca as datas com cuidados marcados. Os cálculos usam o fuso `America/Sao_Paulo`.

### Modo pet perdido

No **RG Pet**, ative **Modo pet perdido** enquanto estiver procurando o pet. Informe desde quando ele está perdido, uma mensagem para quem encontrá-lo, o último local visto, detalhes e um link opcional do mapa. A página pública passa a exibir um alerta vermelho com essas informações e os contatos dos tutores. Desative o modo assim que o pet voltar.

### Privacidade, sessões e uso offline

Na aba **Conta**, **Baixar meus dados (JSON)** exporta uma cópia dos dados pessoais do titular, incluindo pets, tutores, lembretes, vacinas, pesos, checklist, favoritos, acessos e localizações do QR Code e dispositivos de notificação. A exportação não inclui senhas, códigos de acesso nem os tokens internos de compartilhamento. **Sessões ativas** lista os dispositivos conectados e permite sair de todos os outros, mantendo apenas a sessão atual.

O aplicativo registra um service worker que guarda os arquivos estáticos e a página `offline.html`. Sem conexão, o app mostra a página de aviso; as páginas já visitadas podem continuar disponíveis pelo cache do navegador. Os dados são recarregados quando a conexão volta.

Em **Conta**, o cartão **Instalar o aplicativo** mostra o botão de instalação quando o navegador oferece suporte e as instruções de **Adicionar à Tela de Início** no iPhone ou iPad. O app também exibe um aviso global quando algum pet está em modo perdido e badges na navegação com lembretes atrasados, de hoje ou pets perdidos.

### Documentos legais e aceite

As páginas `/legal/termos`, `/legal/privacidade` e `/legal/reembolso` reúnem os Termos de Uso, a Política de Privacidade e as regras de cancelamento e reembolso. Os dados cadastrais exibidos nelas (razão social, CNPJ, endereço, e-mails de suporte e do encarregado e cidade/UF do foro) são preenchidos em **Admin → Documentos legais**. A aba mostra o que ainda falta e permite abrir as três páginas para conferir o resultado.

Enquanto um campo estiver vazio, a página pública exibe `[PREENCHER: ...]` no lugar do dado e um aviso de documento em revisão; quando todos forem preenchidos, o aviso desaparece. Os textos continuam sendo um ponto de partida: faça revisão jurídica e confirme que valores e prazos refletem a oferta real cadastrada na Hotmart antes de divulgar o aplicativo.

O aceite é obrigatório no primeiro acesso e na redefinição de senha. A versão vigente fica em `src/lib/terms.ts`; ao publicar uma mudança relevante, atualize `termsVersion` para que os titulares existentes vejam o aviso de revisão no topo do aplicativo. A data e a versão aceitas ficam registradas na conta e aparecem em **Conta → Documentos e assinatura**.

No Windows, se o Prisma retornar `Schema engine error` ao criar o banco com uma URL relativa, tente inicializá-lo com o caminho absoluto a partir da raiz:

```powershell
$env:DATABASE_URL = 'file:' + ((Join-Path (Get-Location) 'prisma/dev.db') -replace '\\', '/')
npm run db:push
Remove-Item Env:DATABASE_URL
```

## Notificações push

As chaves VAPID podem ficar vazias se você quiser usar o aplicativo sem notificações. Para configurá-las, gere um par com `npx web-push generate-vapid-keys` e informe a chave pública e o assunto em **Admin → Documentos legais e oferta → Configurações do sistema**. A chave privada continua em `VAPID_PRIVATE_KEY`. A chave pública também pode ser lida de `NEXT_PUBLIC_VAPID_PUBLIC_KEY` como fallback. Na aba **Saúde**, em **Notificações de saúde**, use **Ativar Lembretes** e depois **Enviar teste** em um navegador compatível, no localhost ou em HTTPS. Use **Desativar** para parar de receber notificações neste dispositivo.

Para enviar lembretes automaticamente, configure um agendador externo para chamar `GET /api/cron/check-reminders` com o cabeçalho `Authorization: Bearer <CRON_SECRET>` (ou `x-cron-secret`). O segredo não é aceito na URL. Cada execução fica registrada e pode ser acompanhada em **Monitoramento e backups** no painel administrativo. Quando uma execução falha, o app envia um aviso para o e-mail configurado no painel administrativo ou, como fallback, para `ALERT_EMAIL`/`ADMIN_EMAIL`.

## Comunicação e retenção

A central de notificações registra cada tentativa em `NotificationLog`, com canal, categoria, tipo (transacional, promocional ou essencial), status, tentativas, erro, custo e destinatário mascarado. O reprocessamento é permitido apenas para falhas e bloqueios temporários, revalida as preferências e fica na auditoria.

Comunicações em massa só são aceitas para contas com opt-in de marketing ou para uma lista explícita de até 50 contas, com a palavra `ENVIAR` como confirmação. WhatsApp não é usado em massa: mensagens promocionais exigem template aprovado e consentimento próprio. O limite diário e o orçamento mensal de WhatsApp são verificados antes de cada envio.

A rotina de retenção usa apenas dados reais da conta e envia no máximo um lembrete por conta a cada mês, com prioridade para renovação próxima, identificação do pet, perfil incompleto, histórico de saúde vazio e benefícios sem resgate. Ela não usa gamificação, pontos ou pressão e não incentiva uso desnecessário de medicamentos ou consultas. Agende a execução diária:

```cron
20 9 * * * /usr/bin/node --env-file=/srv/clube-no-pet/app/.env --input-type=module -e "const r = await fetch('http://127.0.0.1:3000/api/cron/retention', {headers:{Authorization:'Bearer '+process.env.CRON_SECRET}, signal:AbortSignal.timeout(60000)}); if (!r.ok) throw new Error('HTTP '+r.status)"
```

O operador também pode executar a rotina manualmente em **Admin → Notificações → Executar retenção**.

O expurgo de dados vencidos (sessões, códigos, logs, avistamentos, eventos, resgates e contadores de tentativas) roda em `npm run db:prune` ou pelo cron autenticado `GET/POST /api/cron/prune`, com o mesmo `CRON_SECRET`. Agende-o diariamente junto dos demais crons:

## Monitoramento, backup e manutenção

### Saúde do aplicativo

`GET /api/health` responde `200` quando o banco está acessível e `503` em caso de falha. O JSON informa a latência e a última execução de lembretes, com um indicador `stale` quando ela tem mais de 3 horas. Use esse endereço em um monitor externo (UptimeRobot, Better Stack ou equivalente) apontado para `https://seu-dominio/api/health`; ele não expõe dados pessoais, contagem de contas nem segredos.

### Erros de servidor

Erros de rotas e de renderização são registrados em JSON no stdout, que o systemd captura no `journalctl`. Defina `ERROR_WEBHOOK_URL` para encaminhar o mesmo payload a um serviço de observabilidade (Sentry, Better Stack ou um webhook interno). O envio não inclui cabeçalhos, cookies ou tokens. Se preferir o SDK do Sentry, ele pode ser adicionado depois sem mudar este contrato.

### Avisos por e-mail

Quando a verificação de lembretes falha, ou quando todos os envios de uma execução dão erro, o app envia um aviso para `ALERT_EMAIL` (ou `ADMIN_EMAIL`) pelo Resend. Falhas repetidas em até 6 horas são agrupadas em uma única mensagem para não inundar a caixa de entrada. Em **E-mails** é possível enviar um teste e confirmar a configuração.

### Backup do banco e dos anexos

`npm run db:backup` gera uma cópia consistente do SQLite com a API de backup do `better-sqlite3`, valida com `PRAGMA quick_check` e copia a pasta de anexos de vacinas. As cópias ficam em `BACKUP_DIR` (padrão `backups`), e as mais antigas que `BACKUP_RETENTION_DAYS` (padrão: 14 dias) são removidas. Arquivos de backup contêm dados pessoais: mantenha a pasta com permissão restrita e fora do controle de versão. Faça também uma cópia externa à VPS.

### Limpeza e retenção

`npm run db:prune` remove sessões expiradas ou revogadas há mais de 30 dias, códigos de e-mail vencidos há mais de 7 dias, sessões administrativas antigas, códigos de recuperação usados, auditoria com mais de 180 dias, execuções de lembretes com mais de 90 dias, eventos de cobrança com mais de 5 anos, histórico de notificações com mais de 365 dias, caixa de avisos interna com mais de 180 dias, acessos/avistamentos do QR Code além de `SIGHTING_RETENTION_DAYS` (365 dias por padrão), origens de aquisição além de `ATTRIBUTION_RETENTION_DAYS` (730 dias por padrão), eventos de tag com mais de 2 anos, resgates de benefícios com mais de 5 anos e contadores de tentativas expirados. As duas retenções configuráveis podem ser ajustadas em **Admin → Documentos legais e oferta → Configurações do sistema**. O comando também apaga anexos de vacina sem registro correspondente, preservando arquivos das últimas 24 horas. A retenção está descrita na Política de Privacidade e em [docs/PRIVACY.md](docs/PRIVACY.md).

### Testes automatizados

`npm test` executa testes unitários e de integração: assinatura, webhook da Hotmart, regras de acesso, planos e limites, QR Code/avistamentos, modelos de e-mail, retenção, origem/CSRF, tags, atribuição, token de sessão e formulário de pet. O teste de integração usa um banco SQLite temporário criado na hora, nunca o banco de desenvolvimento. `npm run test:e2e` sobe o build de produção em porta e banco temporários e valida login, pets, QR/NFC, CSRF, exportação, cron e logout. Detalhes em [docs/TESTING.md](docs/TESTING.md).

## Publicação em VPS

O exemplo usa uma VPS Linux com systemd e uma instância do app. Instale Node.js 22 com npm, Git, curl, SQLite e Caddy. Aponte um domínio para o IP da VPS e libere as portas TCP 80 e 443 para o Caddy. [Node.js](https://nodejs.org/en/download) · [Instalação do Caddy](https://caddyserver.com/docs/install)

### Aplicação e banco

Em uma sessão administrativa, crie o usuário de serviço e os diretórios.

```bash
sudo useradd --system --user-group --create-home --shell /bin/bash clube
sudo install -d -m 0750 -o clube -g clube /srv/clube-no-pet
sudo install -d -m 0700 -o clube -g clube /var/lib/clube-no-pet
```

Abra uma sessão com `sudo -iu clube` e clone o repositório, substituindo `URL_DO_REPOSITORIO` pela URL real. Se o projeto ainda estiver apenas no seu computador, copie o código para `/srv/clube-no-pet/app` e comece pelo comando `cd`.

```bash
git clone 'URL_DO_REPOSITORIO' /srv/clube-no-pet/app
cd /srv/clube-no-pet/app
npm ci --include=dev
test -f .env || install -m 0600 .env.example .env
```

Edite o `.env` da VPS e use `DATABASE_URL="file:/var/lib/clube-no-pet/clube.db"`. O arquivo SQLite fica fora do diretório do código para persistir entre atualizações. Para levar os dados locais, faça a [transferência do banco](#transferir-um-banco-existente) antes de inicializar o serviço.

Os anexos de vacinas também devem ficar fora do código. Crie a pasta com permissão do usuário do serviço e aponte `VACCINATION_UPLOAD_DIR` no `.env`:

```bash
sudo install -d -m 0700 -o clube -g clube /var/lib/clube-no-pet/vaccinations
```

```bash
VACCINATION_UPLOAD_DIR="/var/lib/clube-no-pet/vaccinations"
```

Inclua essa pasta nos backups junto com o banco SQLite.

Preencha os segredos e o login administrativo com valores de produção. Configure Hotmart e Resend conforme as seções anteriores. Valide a primeira compra e o acesso antes de ativar `REQUIRE_PAID_SUBSCRIPTION="true"` para os cadastros existentes.

```bash
npm run db:push
npm run build
```

Use `db:push` nesse passo para inicializar um banco vazio. Se o banco transferido já tiver o esquema da v1, aplique a migração versionada ensaiada em uma cópia, conforme o [diagnóstico da versão 2](docs/CLUBE-NO-PET-2.0-DIAGNOSTICO.md). Se o banco já estiver no esquema esperado, prossiga com o build.

### Transferir um banco existente

Para preservar os cadastros locais, use o utilitário `sqlite3` para gerar uma cópia consistente. Execute os comandos abaixo em seu computador, na raiz do projeto. A cópia é criada fora do repositório. Ajuste a origem se o `DATABASE_URL` local apontar para outro arquivo. [Backup pela CLI do SQLite](https://www.sqlite.org/cli.html)

```bash
sqlite3 -readonly -cmd '.timeout 5000' prisma/dev.db ".backup '../clube-transferencia.db'"
sqlite3 -readonly ../clube-transferencia.db 'PRAGMA quick_check;'
```

Quando a checagem retornar `ok`, envie a cópia pela conexão SSH.

```bash
scp ../clube-transferencia.db USUARIO@IP_DA_VPS:~/clube-transferencia.db
```

Na sessão administrativa da VPS, instale a cópia no diretório de dados, ainda com o serviço parado. O comando só faz a cópia se o banco de destino estiver ausente.

```bash
sudo test ! -e /var/lib/clube-no-pet/clube.db &&
  sudo install -m 0600 -o clube -g clube "$HOME/clube-transferencia.db" /var/lib/clube-no-pet/clube.db
```

Se já houver um banco na VPS, preserve-o e planeje a migração antes de fazer a troca. Após transferir a cópia, volte aos comandos de inicialização e build.

### Serviço e HTTPS

Volte à sessão administrativa e crie `/etc/systemd/system/clube-no-pet.service`. Use em `ExecStart` o caminho de `npm` retornado por `command -v npm` na sessão do usuário `clube`. Se o Node estiver fora dos diretórios do exemplo, inclua o diretório retornado por `dirname "$(command -v node)"` na variável `PATH` do serviço.

```ini
[Unit]
Description=Clube No Pet
After=network.target

[Service]
User=clube
Group=clube
WorkingDirectory=/srv/clube-no-pet/app
Environment=NODE_ENV=production
Environment=PATH=/usr/local/bin:/usr/bin:/bin
ExecStart=/usr/bin/npm run start -- --hostname 127.0.0.1 --port 3000
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now clube-no-pet
sudo journalctl -u clube-no-pet -n 50 --no-pager
curl -fsS -o /dev/null http://127.0.0.1:3000/
```

Adicione este bloco ao `/etc/caddy/Caddyfile`, com o domínio real do app. Com o DNS apontado e as portas públicas acessíveis, o Caddy provisiona o certificado e redireciona HTTP para HTTPS. [HTTPS automático do Caddy](https://caddyserver.com/docs/automatic-https)

```caddyfile
clube.seudominio.com.br {
    reverse_proxy 127.0.0.1:3000
}
```

```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl enable --now caddy
sudo systemctl reload caddy
```

Abra o domínio por HTTPS e teste o login do painel em `/admin`. Cadastre `https://clube.seudominio.com.br/api/webhooks/hotmart` na Hotmart e teste a compra, o primeiro acesso e a recuperação de senha. Gere os QR Codes de identificação pelo domínio que será usado pelos tutores.

### Lembretes, backups e atualizações

Para ativar o envio automático de lembretes, configure as chaves VAPID e `CRON_SECRET` no `.env`. Abra `sudo crontab -u clube -e` e adicione a linha abaixo para executar a checagem uma vez por hora. Ajuste `/usr/bin/node` se `command -v node` retornar outro caminho.

```cron
15 * * * * /usr/bin/node --env-file=/srv/clube-no-pet/app/.env --input-type=module -e "const r = await fetch('http://127.0.0.1:3000/api/cron/check-reminders', {headers:{Authorization:'Bearer '+process.env.CRON_SECRET}, signal:AbortSignal.timeout(60000)}); if (!r.ok) throw new Error('HTTP '+r.status)"
```

Faça backups periódicos e mantenha uma cópia fora da VPS. O comando `npm run db:backup` usa a API de backup do SQLite, valida a cópia com `PRAGMA quick_check` e inclui a pasta de anexos de vacinas (`VACCINATION_UPLOAD_DIR`). Aponte `BACKUP_DIR` para fora do código, por exemplo `/var/backups/clube-no-pet`, e mantenha a pasta com permissão `0700`.

```bash
sudo install -d -m 0700 -o clube -g clube /var/backups/clube-no-pet
sudo -iu clube
cd /srv/clube-no-pet/app
npm run db:backup
```

Com o `BACKUP_DIR` configurado no `.env`, agende o backup e a limpeza no mesmo crontab dos lembretes:

```cron
30 2 * * * cd /srv/clube-no-pet/app && /usr/bin/npm run db:backup >> "$HOME/clube-backup.log" 2>&1
45 3 * * 0 cd /srv/clube-no-pet/app && /usr/bin/npm run db:prune >> "$HOME/clube-prune.log" 2>&1
```

Copie os arquivos de backup para outro local com `rsync` ou `scp`. Uma cópia que fica apenas na mesma VPS não protege contra perda do servidor. [CLI do SQLite](https://www.sqlite.org/cli.html)

Em uma atualização feita no mesmo diretório, faça backup e pare o serviço com `sudo systemctl stop clube-no-pet` antes de substituir o código e o build. Como usuário `clube`, atualize o código e execute `npm ci --include=dev`. Para evoluir uma base existente da v1 para a v2, ensaie a migração versionada em uma cópia isolada com `npm run db:migrate -- 20261211_clube_no_pet_v2`. Em produção, pare também as rotinas que escrevem no banco e siga o procedimento de migração e rollback no [diagnóstico da versão 2](docs/CLUBE-NO-PET-2.0-DIAGNOSTICO.md). Execute `npm run build` e, após validar a aplicação, inicie com `sudo systemctl start clube-no-pet` na sessão administrativa. [Hospedagem do Next.js](https://nextjs.org/docs/app/guides/self-hosting)

## Documentação

| Documento | Conteúdo |
| --- | --- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Camadas, fluxo de requisição, módulos, integrações e decisões arquiteturais. |
| [docs/DATA-MODEL.md](docs/DATA-MODEL.md) | Modelos, relações, índices, exclusão e retenção. |
| [docs/API.md](docs/API.md) | Contratos, erros, permissões e catálogo de rotas. |
| [docs/ADMIN.md](docs/ADMIN.md) | Guia do painel administrativo. |
| [docs/PLANS-AND-PERMISSIONS.md](docs/PLANS-AND-PERMISSIONS.md) | Planos, preços e permissões. |
| [docs/BILLING.md](docs/BILLING.md) | Cobrança, Hotmart e reconciliação. |
| [docs/TAGS.md](docs/TAGS.md) | Tags, ativação, QR/NFC e produtos. |
| [docs/PARTNERS.md](docs/PARTNERS.md) | Parceiros, benefícios, campanhas e atribuição. |
| [docs/ATRIBUICAO.md](docs/ATRIBUICAO.md) | Regras de atribuição de aquisição. |
| [docs/SEGURANCA-E-LGPD.md](docs/SEGURANCA-E-LGPD.md) | Segurança, LGPD e pendências operacionais. |
| [docs/PRIVACY.md](docs/PRIVACY.md) | Fluxos de dados, bases legais e retenção. |
| [docs/MIGRACAO-DE-DOMINIO.md](docs/MIGRACAO-DE-DOMINIO.md) | Migração para o domínio definitivo. |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Implantação, cron, webhooks, rollback. |
| [docs/BACKUP-RESTORE.md](docs/BACKUP-RESTORE.md) | Backup e restauração. |
| [docs/TESTING.md](docs/TESTING.md) | Comandos, cobertura e checklist manual. |
| [docs/CHANGELOG.md](docs/CHANGELOG.md) | Histórico das fases. |
| [docs/IMPLEMENTATION-STATUS.md](docs/IMPLEMENTATION-STATUS.md) | Controle de progresso e pendências por funcionalidade. |
| [docs/CLUBE-NO-PET-2.0-DIAGNOSTICO.md](docs/CLUBE-NO-PET-2.0-DIAGNOSTICO.md) | Diagnóstico técnico da versão 2. |
| [docs/CLUBE-NO-PET-2.0-ROADMAP.md](docs/CLUBE-NO-PET-2.0-ROADMAP.md) | Roadmap por fases. |

## Comandos

| Comando | Finalidade |
| --- | --- |
| `npm run dev` | Inicia o servidor de desenvolvimento. |
| `npm run db:push` | Sincroniza o banco local com o esquema Prisma e regenera o cliente. |
| `npm run db:backfill-tutors` | Cria o tutor principal dos pets existentes a partir da conta do titular. |
| `npm run db:generate` | Regenera o Prisma Client em `src/generated/prisma`. |
| `npm run db:backup` | Copia o banco SQLite e os anexos, valida a cópia e aplica a retenção. |
| `npm run db:prune` | Remove dados vencidos (sessões, códigos, auditoria antiga, avistamentos, notificações, eventos, resgates, contadores de tentativas) e anexos órfãos. Também disponível pelo cron `/api/cron/prune`. |
| `npm test` | Executa os testes unitários e de integração do projeto (incluindo o banco isolado temporário). |
| `npm run test:e2e` | Executa o teste end-to-end por HTTP contra o build de produção, em banco temporário. Requer `npm run build` antes. |
| `npm run build` | Gera o Prisma Client, compila e verifica o projeto para produção. O build baixa fontes do Google Fonts. |
| `npm run start` | Inicia o servidor de produção após um build bem-sucedido. |
