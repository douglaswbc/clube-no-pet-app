export type RecipeSpecies = "Cão" | "Gato" | "Ambos";

export interface PetiscoRecipe {
  slug: string;
  title: string;
  species: RecipeSpecies;
  prepTime: string;
  category: string;
  emoji: string;
  summary: string;
  ingredients: string[];
  steps: string[];
  nutritionTip: string;
}

export const PETISCOS_RECIPES: PetiscoRecipe[] = [
  {
    slug: "biscoito-abobora-aveia",
    title: "Biscoito Dourado de Abóbora e Aveia",
    species: "Cão",
    prepTime: "25 min",
    category: "Assado Crocante",
    emoji: "🎃",
    summary:
      "Rico em fibras suaves para o intestino, ideal para treinar comandos e recompensar passeios.",
    ingredients: [
      "1 xícara de purê de abóbora cabotiá cozida (sem sal ou temperos)",
      "1 e 1/2 xícara de farinha de aveia",
      "1 ovo caipira",
      "1 pitada de cúrcuma (opcional, anti-inflamatório natural)",
    ],
    steps: [
      "Pré-aqueça o forno a 180 °C e forre uma assadeira com papel manteiga.",
      "Misture o purê de abóbora frio, o ovo e a cúrcuma até formar um creme homogêneo.",
      "Adicione a farinha de aveia aos poucos até obter uma massa firme que não grude nas mãos.",
      "Abra a massa com 0,5 cm de espessura, corte em ossinhos ou quadradinhos e asse por 18 a 22 minutos até dourar.",
    ],
    nutritionTip:
      "Deixe esfriar completamente antes de servir. Conserve em pote fechado por até 5 dias ou congele por 30 dias.",
  },
  {
    slug: "cubinhos-melancia-agua-coco",
    title: "Cubinhos Gelados de Melancia e Hortelã",
    species: "Cão",
    prepTime: "10 min + freezer",
    category: "Refrescante",
    emoji: "🍉",
    summary:
      "Hidratação pura para dias quentes pós-passeio, sem adição de açúcares.",
    ingredients: [
      "2 xícaras de melancia sem sementes e sem casca",
      "1/2 xícara de água de coco natural (sem conservantes)",
      "2 folhinhas de hortelã fresca bem lavadas",
    ],
    steps: [
      "Retire cuidadosamente todas as sementes da melancia.",
      "Bata a melancia, a água de coco e a hortelã no liquidificador até ficar bem liso.",
      "Despeje em forminhas de gelo de silicone (preferencialmente em formato de patinha).",
      "Leve ao freezer por no mínimo 4 horas antes de oferecer 1 cubinho por vez.",
    ],
    nutritionTip:
      "Ótimo para cães que bebem pouca água no verão. Sempre ofereça sob supervisão para evitar que engulam inteiro.",
  },
  {
    slug: "petisco-atum-batata-doce-gato",
    title: "Bolinhas Macias de Atum para Gatos",
    species: "Gato",
    prepTime: "20 min",
    category: "Proteico Macio",
    emoji: "🐟",
    summary:
      "Agrada até os felinos mais exigentes com aroma irresistível de peixe e textura macia.",
    ingredients: [
      "1 lata de atum em água (nunca em óleo), bem escorrida",
      "2 colheres de sopa de batata-doce cozida e amassada sem sal",
      "1 ovo",
      "1 colher de sopa de farinha de arroz ou aveia fina",
    ],
    steps: [
      "Pré-aqueça o forno a 180 °C.",
      "Amasse o atum escorrido com um garfo e misture com a batata-doce e o ovo.",
      "Acrescente a farinha de arroz apenas o suficiente para dar liga.",
      "Faça bolinhas bem pequenas (tamanho de grão-de-bico) e asse por 12 a 15 minutos.",
    ],
    nutritionTip:
      "Ofereça de 2 a 4 bolinhas por dia como agrado. Por ser úmido, guarde na geladeira por até 3 dias.",
  },
  {
    slug: "caldo-ossos-patinha",
    title: "Gelatinha Natural de Caldo de Ossos",
    species: "Ambos",
    prepTime: "20 min + geladeira",
    category: "Imunidade & Articulações",
    emoji: "🦴",
    summary:
      "Fonte natural de colágeno e hidratação segura para cães e gatos de todas as idades.",
    ingredients: [
      "250 g de pés de frango ou ossos de frango crus para caldo (com cartilagem)",
      "1 litro de água filtrada",
      "1 colher de chá de vinagre de maçã orgânico",
      "1 cenoura pequena em rodelas (sem temperos, cebola ou alho)",
    ],
    steps: [
      "Cozinhe os ingredientes em fogo bem baixo (ou panela lenta) por 2 a 3 horas até reduzir pela metade.",
      "COE COMPLETAMENTE e descarte todos os ossos cozidos (nunca ofereça ossos cozidos ao pet).",
      "Leve o líquido coado à geladeira até firmar em consistência de gelatina natural e retire eventual camada de gordura do topo.",
      "Corte em cubinhos ou sirva 1 colher por cima da ração ou alimentação natural.",
    ],
    nutritionTip:
      "NUNCA adicione sal, cebola ou alho ao caldo. O vinagre ajuda a extrair os minerais e o colágeno das cartilagens.",
  },
  {
    slug: "chips-maca-banana-canela",
    title: "Rosquinhas de Banana, Aveia e Maçã",
    species: "Cão",
    prepTime: "25 min",
    category: "Assado Doce Natural",
    emoji: "🍎",
    summary:
      "Aroma suave e adocicado naturalmente pela fruta, ótimo para treinos de passeio.",
    ingredients: [
      "1 banana nanica bem madura amassada",
      "1/2 maçã ralada (sem sementes e sem talo)",
      "1 xícara de aveia em flocos finos",
      "1 pitada mínima de canela em pó (opcional)",
    ],
    steps: [
      "Pré-aqueça o forno a 180 °C.",
      "Retire todas as sementes da maçã (sementes de maçã contêm compostos tóxicos e não devem ir na receita).",
      "Misture a banana amassada, a maçã ralada, a aveia e a canela até formar massa moldável.",
      "Modele pequenas moedas achatadas e asse por 18 minutos até ficarem douradas e firmes.",
    ],
    nutritionTip:
      "A banana traz potássio e palatabilidade sem precisar de açúcar ou mel.",
  },
  {
    slug: "sardinha-crocante-gatos",
    title: "Biscoitinhos de Sardinha e Salsa",
    species: "Gato",
    prepTime: "20 min",
    category: "Ômega-3",
    emoji: "🐾",
    summary:
      "Rico em Ômega-3 para brilho da pelagem e saúde da pele de gatos e cães pequenos.",
    ingredients: [
      "1 lata de sardinha em água (sem óleo e sem molho de tomate), escorrida",
      "3 colheres de sopa de farinha de aveia",
      "1 colher de chá de salsinha fresca picada bem fininha",
      "1 colher de sopa de água filtrada se necessário",
    ],
    steps: [
      "Amasse bem a sardinha garantindo que não reste nenhuma espinha dura.",
      "Misture a aveia e a salsinha picada até formar uma massa homogênea.",
      "Abra sobre papel manteiga e corte em quadradinhos de 1 cm.",
      "Asse a 180 °C por 12 a 15 minutos até secar levemente nas bordas.",
    ],
    nutritionTip:
      "Ideal como recompensa de enriquecimento ambiental dentro de tapetes de lamber ou bolinhas interativas.",
  },
  {
    slug: "picolé-iogurte-morango",
    title: "Creminho Gelado de Iogurte e Morango",
    species: "Cão",
    prepTime: "8 min + freezer",
    category: "Probiótico Refrescante",
    emoji: "🍓",
    summary:
      "Lanchinho cremoso com probióticos naturais para dias quentes.",
    ingredients: [
      "1 pote (170 g) de iogurte natural integral SEM açúcar e SEM adoçante (zero xilitol)",
      "4 morangos frescos bem lavados e sem folhinhas",
      "1 colher de sopa de pasta de amendoim integral pura (apenas amendoim, sem açúcar/xilitol)",
    ],
    steps: [
      "Confira o rótulo do iogurte e da pasta de amendoim para ter certeza absoluta de que não contêm xilitol (altamente tóxico para cães).",
      "Pique os morangos em pedacinhos pequenos ou bata tudo no mixer.",
      "Distribua em forminhas ou dentro de um brinquedo recheável.",
      "Congele por 3 horas e sirva em local fácil de limpar.",
    ],
    nutritionTip:
      "Para cães sensíveis à lactose, substitua o iogurte por leite de coco culinário puro sem açúcar ou iogurte sem lactose.",
  },
  {
    slug: "muffin-frango-cenoura",
    title: "Muffin Salgado de Frango e Cenoura",
    species: "Ambos",
    prepTime: "30 min",
    category: "Festa & Mimo Especial",
    emoji: "🥕",
    summary:
      "Receita nutritiva e macia para aniversários pet ou dias especiais, segura para cães e gatos.",
    ingredients: [
      "150 g de peito de frango cozido apenas em água e desfiado bem fino",
      "1/2 cenoura pequena ralada fina",
      "1 ovo",
      "2 colheres de sopa de farinha de aveia",
      "2 colheres de sopa de água do cozimento do frango (sem sal)",
    ],
    steps: [
      "Pré-aqueça o forno a 180 °C e unte forminhas de silicone para mini-muffin (sem usar manteiga com sal).",
      "Bata o ovo com a água do cozimento do frango e misture a cenoura ralada e o frango desfiado.",
      "Incorpore a farinha de aveia até formar uma massa cremosa.",
      "Asse por 18 a 20 minutos, espere esfriar totalmente e sirva em porções proporcionais ao porte do pet.",
    ],
    nutritionTip:
      "Para gatos, desfie o frango em pedaços bem miúdos e sirva 1/3 de mini-muffin morno ou em temperatura ambiente.",
  },
];
