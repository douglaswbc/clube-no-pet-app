export interface ChecklistItemDef {
  key: string;
  title: string;
  description: string;
  frequency: string;
}

export const MONTHLY_HEALTH_CHECKLIST: ChecklistItemDef[] = [
  {
    key: "saude_coleira_id",
    title: "Conferir coleira, costura e plaquinha de ID",
    description:
      "Verifique se os nós/fechos estão firmes, faça o teste dos 2 dedos e confira se o telefone na plaquinha está legível.",
    frequency: "Mensal",
  },
  {
    key: "saude_antipulgas",
    title: "Checar proteção contra pulgas e carrapatos",
    description:
      "Observe a pele atrás das orelhas, axilas e base da cauda, e confirme a data da próxima dose do antiparasitário.",
    frequency: "Mensal",
  },
  {
    key: "saude_unhas_orelhas",
    title: "Inspecionar orelhas, patinhas e unhas",
    description:
      "Verifique se há vermelhidão ou odor nas orelhas, ressecamento nos coxins e se as unhas precisam de corte.",
    frequency: "Quinzenal",
  },
  {
    key: "saude_higiene_potes",
    title: "Higienizar comedouros, bebedouros e brinquedos",
    description:
      "Lave potes com água morna e detergente neutro para evitar biofilme, e higienize brinquedos de corda e pelúcia.",
    frequency: "Semanal",
  },
  {
    key: "saude_peso_escore",
    title: "Acompanhar peso e escore corporal",
    description:
      "Pese seu pet e sinta suavemente as costelas — elas devem ser palpáveis sem excesso de gordura por cima.",
    frequency: "Mensal",
  },
  {
    key: "saude_carteirinha",
    title: "Revisar carteirinha de vacinas e vermífugo",
    description:
      "Confirme se há reforços anuais ou semestrais se aproximando nos próximos 30 dias.",
    frequency: "Mensal",
  },
];
