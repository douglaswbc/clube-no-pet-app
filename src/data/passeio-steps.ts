export interface PasseioStep {
  stepNumber: number;
  key: string;
  title: string;
  subtitle: string;
  duration: string;
  badge: string;
  summary: string;
  instructions: string[];
  proTip: string;
  checklistLabel: string;
}

export const PASSEIO_STEPS: PasseioStep[] = [
  {
    stepNumber: 1,
    key: "passeio_etapa_1",
    title: "Ajuste Seguro & Regra dos 2 Dedos",
    subtitle: "Antes de sair de casa: conforto, segurança e postura calma",
    duration: "5 min antes do passeio",
    badge: "Base Essencial",
    summary:
      "Uma coleira artesanal bem ajustada evita fugas e não machuca a traqueia do seu pet. Antes de colocar a guia, faça o teste dos 2 dedos e espere ele acalmar próximo à porta.",
    instructions: [
      "Coloque a coleira ou peitoral e deslize dois dedos (indicador e médio) lado a lado entre a peça e o pescoço do pet.",
      "Se não couberem dois dedos confortavelmente, está apertada demais; se sobrar espaço para a mão inteira ou passar pelas orelhas, está frouxa e há risco de fuga.",
      "Para cães que ainda puxam muito, prefira peitoral em Y ou guia conectada de forma que não pressione a garganta.",
      "Ao pegar a guia, só abra a porta quando o pet estiver com as 4 patas no chão (sem pular ou latir). Se agitar, pare e espere 5 segundos.",
    ],
    proTip:
      "Regra de ouro do Ateliê Nó Pet: confira a regra dos 2 dedos mensalmente em filhotes ou após banho e tosa, quando o volume do pelo muda!",
    checklistLabel: "Dominei o ajuste dos 2 dedos e saída calma",
  },
  {
    stepNumber: 2,
    key: "passeio_etapa_2",
    title: "O Poder da Guia Frouxa em Casa",
    subtitle: "Treino sem distrações para criar o hábito de andar ao seu lado",
    duration: "5 a 10 min por sessão",
    badge: "Reforço Positivo",
    summary:
      "Comece no corredor ou quintal, onde há menos cheiros e estímulos. O objetivo é ensinar que estar ao seu lado com a guia em formato de 'J' (frouxa) gera recompensas.",
    instructions: [
      "Separe petiscos naturais macios e picados em tamanho pequeno (ex.: cubinhos de frango ou biscoito natural quebrado).",
      "Segure a guia sem tensionar, deixando uma leve barriga em forma de 'J'. Dê um passo e chame o nome do pet com voz alegre.",
      "Assim que ele andar 2 ou 3 passos ao seu lado com a guia frouxa, marque com 'Isso!' ou 'Muito bem!' e entregue o petisco na altura da sua perna.",
      "Repita alternando esquerda e direita em sessões curtas de 5 minutos, encerrando sempre com uma vitória e carinho.",
    ],
    proTip:
      "Entregue o petisco sempre perto da sua coxa, e não à sua frente — assim seu pet aprende qual é a 'zona mágica' do passeio.",
    checklistLabel: "Pratiquei guia frouxa em ambiente calmo",
  },
  {
    stepNumber: 3,
    key: "passeio_etapa_3",
    title: "Técnica da Árvore (Estátua) na Rua",
    subtitle: "O que fazer no exato segundo em que o pet esticar a guia",
    duration: "Durante todo o passeio",
    badge: "Controle de Puxão",
    summary:
      "Puxar funciona porque leva o pet até o poste ou outro cão. Quando você vira uma 'árvore' imóvel no momento da tensão, ele descobre que puxar faz o passeio pausar.",
    instructions: [
      "No instante em que sentir a guia esticar, pare de andar imediatamente e mantenha as mãos junto ao corpo, sem dar trancos.",
      "Não puxe de volta nem dê bronca: apenas aguarde em silêncio até o pet olhar para você ou dar um passo atrás afrouxando a guia.",
      "Assim que a guia formar o 'J' novamente, elogie ('Isso!') e volte a caminhar na direção desejada.",
      "Se o estímulo à frente for forte demais (outro cão muito agitado), faça um giro suave em U convidando o pet com um petisco no nariz ('Vamos!').",
    ],
    proTip:
      "Consistência é tudo: se você ceder 1 vez e andar enquanto ele puxa, o cérebro dele entende que insistir funciona. Seja paciente nos primeiros dias!",
    checklistLabel: "Apliquei a técnica da árvore sem dar trancos",
  },
  {
    stepNumber: 4,
    key: "passeio_etapa_4",
    title: "Passeio Farejador & Descompressão",
    subtitle: "Equilibrando foco no tutor com liberdade para cheirar",
    duration: "15 a 30 min",
    badge: "Bem-Estar",
    summary:
      "Cheirar é a rede social dos cães e reduz drasticamente a ansiedade. Um passeio equilibrado alterna momentos de caminhada próxima com pausas liberadas para farejar.",
    instructions: [
      "Use um comando de liberação como 'Pode cheirar!' quando chegarem a um gramado seguro ou árvore limpa.",
      "Durante a pausa de faro, mantenha a guia solta acompanhando o pet sem esticar para que ele explore com calma.",
      "Após 20 a 30 segundos, chame pelo nome, recompense quando ele olhar para você e retome a caminhada.",
      "Em casa, após o passeio, ofereça água fresca e confira se não há carrapatos ou espinhos entre os dedos.",
    ],
    proTip:
      "15 minutos de passeio com estímulo olfativo cansam mais mentalmente — e deixam o pet mais sereno — do que 40 minutos de caminhada acelerada sem pausas!",
    checklistLabel: "Incluí pausas de faro e comando de liberação",
  },
];
