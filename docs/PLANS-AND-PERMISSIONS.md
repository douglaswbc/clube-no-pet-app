# Planos e permissões da versão 2

| Plano | Mensal inicial | Anual inicial | Pets |
| --- | --- | --- | --- |
| Essencial | Gratuito | Gratuito | 1 |
| Proteção Plus | R$ 9,90 | R$ 97,00 | 1 |
| Família Pet | R$ 19,90 | R$ 197,00 | 5 |

Os preços abaixo são a oferta comercial vigente e os valores da interface vêm do catálogo (`Plan`/`PlanPrice`), com `provider = "mercadopago"` nos planos pagos. O Essencial é gratuito e entrega identidade, QR Code, modo perdido, avistamentos essenciais, ficha de emergência, vacinação básica, guia de passeio, receitas naturais e controles de privacidade; lembretes, notificações push, histórico avançado, anexos e controle de peso são recursos dos planos pagos. O Essencial oferece identidade, QR Code, localização autorizada, modo perdido, contatos e carteira básica. A consulta básica mostra as dez localizações compartilhadas mais recentes. O Proteção Plus inclui acesso ao histórico avançado, peso, anexos e lembretes. O Família Pet aumenta a quantidade de pets e contatos cadastráveis. Gestão compartilhada com autorização individual, WhatsApp e benefícios dependem das fases dos respectivos módulos.

Use **Admin → Gerenciar planos e ofertas** para editar planos existentes e as versões de preço. O plano padrão conserva os recursos de identificação, vacinação básica, privacidade e recuperação. Os preços usam centavos inteiros. A vigência promocional é interpretada em America/Sao_Paulo.

Os slugs `essencial`, `protecao-plus` e `familia-pet` são referências estáveis da carga inicial e da compatibilidade com contas antigas. A composição, o nome exibido, os limites e as ofertas podem ser atualizados pelo painel.

O servidor aplica cotas ao adicionar pets e responsáveis e ao enviar anexos de vacinação. Ao voltar ao Essencial, registros existentes continuam disponíveis para o titular e o QR Code continua ativo. A cota limita novos registros. Restrições do plano também são aplicadas ao envio de lembretes e Web Push. Arquivos já enviados seguem acessíveis pelo titular.

O cadastro experimental usa `FREEMIUM_PREVIEW_ENABLED`. O tutor recebe o código por e-mail e define nome, senha e consentimento ao confirmar. Pode voltar ao cadastro e pedir outro código para retomar. O fluxo leva à aba RG Pet, onde pode criar o primeiro pet e ativar o QR Code.
