/**
 * Catálogo central de recursos do Clube Nó Pet.
 *
 * Os identificadores abaixo são estáveis: são usados no banco (PlanFeature),
 * nas regras de servidor e na interface. Renomear um identificador exige
 * migração de dados e atualização dos planos existentes.
 */
export const featureCatalog = {
  "pet.identity": {
    label: "Identidade digital do pet",
    description: "Ficha digital com foto, dados do animal e contatos autorizados.",
    category: "Identificação",
  },
  "pet.qrcode": {
    label: "QR Code de identificação",
    description: "Página pública de recuperação acessível pela leitura do QR Code.",
    category: "Identificação",
  },
  "pet.nfc": {
    label: "Compatibilidade com NFC",
    description: "O mesmo link público pode ser gravado em etiquetas NFC.",
    category: "Identificação",
  },
  "pet.lost_mode": {
    label: "Modo pet perdido",
    description: "Alerta na página pública com informações de busca e contatos.",
    category: "Identificação",
  },
  "pet.sighting.basic": {
    label: "Avistamentos essenciais",
    description: "Recebe as localizações compartilhadas mais recentes.",
    category: "Identificação",
  },
  "pet.sighting.history": {
    label: "Histórico avançado de avistamentos",
    description: "Histórico completo de acessos e localizações do QR Code.",
    category: "Identificação",
  },
  "pet.emergency": {
    label: "Ficha de emergência",
    description: "Veterinário, clínica, microchip, alergias e plano de saúde.",
    category: "Saúde",
  },
  "pet.vaccination.basic": {
    label: "Carteira de vacinação básica",
    description: "Registro das vacinas aplicadas e próximas doses.",
    category: "Saúde",
  },
  "pet.vaccination.advanced": {
    label: "Carteira de vacinação avançada",
    description: "Histórico completo com veterinário, observações e comprovantes.",
    category: "Saúde",
  },
  "pet.weight": {
    label: "Controle de peso",
    description: "Evolução de peso com gráfico e histórico de medições.",
    category: "Saúde",
  },
  "pet.reminders": {
    label: "Lembretes recorrentes",
    description: "Lembretes de vacinas, antipulgas, consultas e cuidados.",
    category: "Saúde",
  },
  "pet.documents": {
    label: "Documentos e comprovantes",
    description: "Anexos de exames, comprovantes de vacinação e documentos.",
    category: "Saúde",
  },
  "pet.shared_access": {
    label: "Gestão compartilhada",
    description: "Mais de um responsável autorizado cuidando do mesmo pet.",
    category: "Família",
  },
  "notification.push": {
    label: "Notificações push",
    description: "Alertas de avistamentos, lembretes e avisos da conta no navegador.",
    category: "Comunicação",
  },
  "notification.preferences": {
    label: "Preferências de notificação",
    description: "Escolha quais avisos deseja receber e por qual canal.",
    category: "Comunicação",
  },
  "notification.whatsapp": {
    label: "Alertas por WhatsApp",
    description: "Canal oficial do WhatsApp Business, quando configurado.",
    category: "Comunicação",
  },
  "benefits.access": {
    label: "Clube de benefícios",
    description: "Descontos e benefícios de parceiros quando disponíveis na região.",
    category: "Clube",
  },
  "export.advanced": {
    label: "Exportação avançada",
    description: "Exportação completa de documentos e histórico de saúde.",
    category: "Conta",
  },
  "privacy.controls": {
    label: "Controles de privacidade",
    description: "Escolha o que aparece publicamente na identificação do pet.",
    category: "Conta",
  },
} as const;

export type FeatureKey = keyof typeof featureCatalog;
export const featureKeys = Object.keys(featureCatalog) as FeatureKey[];
export const featureCategories = ["Identificação", "Saúde", "Família", "Comunicação", "Clube", "Conta"] as const;

export function isFeatureKey(value: string): value is FeatureKey {
  return Object.prototype.hasOwnProperty.call(featureCatalog, value);
}

export function featureLabel(key: FeatureKey) {
  return featureCatalog[key].label;
}

/** Recursos que nunca podem ser desligados no plano gratuito. */
export const protectedFreeFeatures: FeatureKey[] = [
  "pet.identity",
  "pet.qrcode",
  "pet.nfc",
  "pet.lost_mode",
  "pet.sighting.basic",
  "pet.emergency",
  "pet.vaccination.basic",
  "privacy.controls",
];
