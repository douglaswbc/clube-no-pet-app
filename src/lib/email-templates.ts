import type { NotificationCategory } from "@/lib/notification-preferences";

/**
 * Modelos transacionais em texto simples.
 *
 * Regras:
 * - Não há HTML nem execução de código: o corpo é texto e as variáveis são
 *   substituídas literalmente.
 * - Apenas as variáveis declaradas em cada modelo são aceitas.
 * - Os padrões ficam no código; o painel pode sobrescrever assunto e corpo sem
 *   novo build. Nenhum segredo é armazenado aqui.
 */
export const emailTemplateKeys = [
  "welcome",
  "verify_email",
  "account_recovery",
  "security_alert",
  "subscription_active",
  "subscription_renewal",
  "subscription_expired",
  "subscription_cancelled",
  "tag_activated",
  "sighting",
  "health_reminder",
  "benefit_available",
  "support_update",
  "retention_profile",
  "retention_identification",
  "retention_health_history",
  "marketing_update",
] as const;
export type EmailTemplateKey = (typeof emailTemplateKeys)[number];

export const emailTemplateCategories = ["transactional", "promotional", "essential"] as const;

export const commonVariables = ["nome", "email", "link", "data", "detalhe"] as const;

export interface EmailTemplateDefinition {
  key: EmailTemplateKey;
  name: string;
  subject: string;
  body: string;
  kind: (typeof emailTemplateCategories)[number];
  category: NotificationCategory;
  variables: string[];
}

const defaults: Record<EmailTemplateKey, Omit<EmailTemplateDefinition, "key">> = {
  welcome: {
    name: "Boas-vindas",
    subject: "Bem-vindo ao Clube Nó Pet, {{nome}}",
    body:
      "Olá, {{nome}}!\n\nSua conta no Clube Nó Pet está pronta. Complete o perfil do seu pet para deixar a identificação e os lembretes de saúde sempre atualizados.\n\nAbra o aplicativo: {{link}}\n\nSe precisar de ajuda, responda este e-mail.",
    kind: "transactional",
    category: "support",
    variables: ["nome", "email", "link"],
  },
  verify_email: {
    name: "Verificação de e-mail",
    subject: "Confirme seu e-mail no Clube Nó Pet",
    body:
      "Olá, {{nome}}!\n\nSeu código de confirmação é {{codigo}}. Ele expira em {{validade}} e só pode ser usado uma vez.\n\nSe você não solicitou o cadastro, ignore esta mensagem.",
    kind: "transactional",
    category: "security",
    variables: ["nome", "email", "codigo", "validade"],
  },
  account_recovery: {
    name: "Recuperação de acesso",
    subject: "Código para redefinir sua senha",
    body:
      "Olá, {{nome}}!\n\nSeu código de recuperação é {{codigo}}. Ele expira em {{validade}} e só pode ser usado uma vez.\n\nSe você não solicitou a alteração, ignore esta mensagem e revise suas sessões.",
    kind: "transactional",
    category: "security",
    variables: ["nome", "email", "codigo", "validade"],
  },
  security_alert: {
    name: "Alerta de segurança",
    subject: "Aviso de segurança na sua conta",
    body:
      "Olá, {{nome}}!\n\nRegistramos {{detalhe}} em {{data}}.\n\nSe não reconhece esta atividade, redefina sua senha e encerre as outras sessões: {{link}}",
    kind: "essential",
    category: "security",
    variables: ["nome", "email", "detalhe", "data", "link"],
  },
  subscription_active: {
    name: "Assinatura ativada",
    subject: "Sua assinatura do Clube Nó Pet está ativa",
    body:
      "Olá, {{nome}}!\n\nSeu plano {{plano}} foi ativado. O período pago vai até {{data}}.\n\nAcesse sua conta: {{link}}",
    kind: "transactional",
    category: "subscription",
    variables: ["nome", "email", "plano", "data", "link"],
  },
  subscription_renewal: {
    name: "Renovação próxima",
    subject: "Sua assinatura do Clube Nó Pet renova em breve",
    body:
      "Olá, {{nome}}!\n\nSeu plano {{plano}} renova em {{data}}. Se precisar revisar os dados de pagamento, use o link enviado pelo provedor ou abra sua conta: {{link}}",
    kind: "transactional",
    category: "subscription",
    variables: ["nome", "email", "plano", "data", "link"],
  },
  subscription_expired: {
    name: "Assinatura expirada",
    subject: "Sua assinatura do Clube Nó Pet expirou",
    body:
      "Olá, {{nome}}!\n\nO período pago do plano {{plano}} terminou em {{data}}. Seus dados continuam disponíveis conforme a política de retenção.\n\nPara reativar, abra sua conta: {{link}}",
    kind: "transactional",
    category: "subscription",
    variables: ["nome", "email", "plano", "data", "link"],
  },
  subscription_cancelled: {
    name: "Assinatura cancelada",
    subject: "Cancelamento da assinatura do Clube Nó Pet",
    body:
      "Olá, {{nome}}!\n\nRegistramos o cancelamento do plano {{plano}}. O acesso pago permanece até {{data}}, quando aplicável.\n\nConsulte sua conta: {{link}}",
    kind: "transactional",
    category: "subscription",
    variables: ["nome", "email", "plano", "data", "link"],
  },
  tag_activated: {
    name: "Tag ativada",
    subject: "Sua tag do Clube Nó Pet foi ativada",
    body:
      "Olá, {{nome}}!\n\nA tag {{detalhe}} foi ativada. Confira o perfil público e os contatos do pet: {{link}}\n\nSe você não reconhece esta ativação, bloqueie a tag na aba Conta.",
    kind: "transactional",
    category: "security",
    variables: ["nome", "email", "detalhe", "link"],
  },
  sighting: {
    name: "Avistamento",
    subject: "Novo aviso sobre {{pet}}",
    body:
      "Olá, {{nome}}!\n\n{{detalhe}}\n\nAbra o histórico de localizações do pet: {{link}}\n\nPor segurança, não enviamos coordenadas por e-mail.",
    kind: "transactional",
    category: "sighting",
    variables: ["nome", "email", "pet", "detalhe", "link"],
  },
  health_reminder: {
    name: "Lembrete de saúde",
    subject: "Lembrete de cuidado para {{pet}}",
    body:
      "Olá, {{nome}}!\n\n{{detalhe}}\n\nAbra a aba Saúde para registrar o cuidado: {{link}}\n\nEste lembrete não substitui a avaliação de um médico-veterinário.",
    kind: "transactional",
    category: "health",
    variables: ["nome", "email", "pet", "detalhe", "link"],
  },
  benefit_available: {
    name: "Benefício disponível",
    subject: "Um benefício do Clube pode interessar você",
    body:
      "Olá, {{nome}}!\n\n{{detalhe}}\n\nConfira as regras e o resgate na aba Benefícios: {{link}}",
    kind: "transactional",
    category: "benefits",
    variables: ["nome", "email", "detalhe", "link"],
  },
  support_update: {
    name: "Atualização de atendimento",
    subject: "Atualização do seu atendimento no Clube Nó Pet",
    body:
      "Olá, {{nome}}!\n\n{{detalhe}}\n\nAbra sua conta para acompanhar o atendimento: {{link}}",
    kind: "transactional",
    category: "support",
    variables: ["nome", "email", "detalhe", "link"],
  },
  retention_profile: {
    name: "Perfil incompleto",
    subject: "Complete o perfil de {{pet}}",
    body:
      "Olá, {{nome}}!\n\n{{detalhe}}\n\nPerfis completos ajudam quem encontra seu pet a entrar em contato. Abra o cadastro: {{link}}",
    kind: "transactional",
    category: "support",
    variables: ["nome", "email", "pet", "detalhe", "link"],
  },
  retention_identification: {
    name: "Identificação desatualizada",
    subject: "Revise a identificação de {{pet}}",
    body:
      "Olá, {{nome}}!\n\n{{detalhe}}\n\nMantenha os contatos e a tag atualizados: {{link}}",
    kind: "transactional",
    category: "sighting",
    variables: ["nome", "email", "pet", "detalhe", "link"],
  },
  retention_health_history: {
    name: "Histórico de saúde",
    subject: "Mantenha o histórico de {{pet}} atualizado",
    body:
      "Olá, {{nome}}!\n\n{{detalhe}}\n\nRegistre vacinas, pesos e consultas na aba Saúde: {{link}}\n\nEste aviso não substitui a avaliação de um médico-veterinário.",
    kind: "transactional",
    category: "health",
    variables: ["nome", "email", "pet", "detalhe", "link"],
  },
  marketing_update: {
    name: "Novidades e ofertas",
    subject: "Novidades do Clube Nó Pet",
    body:
      "Olá, {{nome}}!\n\n{{detalhe}}\n\nPara deixar de receber comunicações promocionais, ajuste suas preferências na Conta. Avisos de segurança e transacionais continuam ativos.",
    kind: "promotional",
    category: "marketing",
    variables: ["nome", "email", "detalhe", "link"],
  },
};

export function emailTemplateDefinition(key: string): EmailTemplateDefinition | null {
  if (!(emailTemplateKeys as readonly string[]).includes(key)) return null;
  const definition = defaults[key as EmailTemplateKey];
  return { key: key as EmailTemplateKey, ...definition };
}

export function emailTemplateDefinitions(): EmailTemplateDefinition[] {
  return emailTemplateKeys.map((key) => ({ key, ...defaults[key] }));
}

export function isEmailTemplateKey(value: string): value is EmailTemplateKey {
  return (emailTemplateKeys as readonly string[]).includes(value);
}

const variablePattern = /\{\{\s*([a-z0-9_]+)\s*\}\}/gi;

/** Lista variáveis encontradas em um texto e as que não são permitidas. */
export function templateVariables(text: string): { found: string[]; unknown: string[] } {
  const found = new Set<string>();
  for (const match of text.matchAll(variablePattern)) found.add(match[1].toLowerCase());
  return { found: [...found], unknown: [] };
}

export function unknownTemplateVariables(text: string, allowed: string[]): string[] {
  const normalized = new Set(allowed.map((item) => item.toLowerCase()));
  const { found } = templateVariables(text);
  return found.filter((item) => !normalized.has(item));
}

/**
 * Substitui apenas variáveis conhecidas. Valores são normalizados em texto,
 * têm quebras de linha preservadas quando o modelo permite e nunca passam por
 * `dangerouslySetInnerHTML`.
 */
export function renderEmailTemplate(text: string, variables: Record<string, string | number | null | undefined>): string {
  return text.replace(variablePattern, (_, rawName: string) => {
    const value = variables[rawName.toLowerCase()];
    return value === null || value === undefined ? "" : String(value);
  });
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  const visible = local.slice(0, 1);
  return `${visible}***@${domain}`;
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return "***";
  return `***${digits.slice(-4)}`;
}

/** Normaliza o telefone para o formato E.164 brasileiro quando possível. */
export function normalizeWhatsAppPhone(input: string): { phone: string; valid: boolean } {
  const digits = input.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) return { phone: "", valid: false };
  const withCountry = digits.startsWith("55") ? digits : `55${digits}`;
  if (withCountry.length < 12 || withCountry.length > 15) return { phone: "", valid: false };
  return { phone: `+${withCountry}`, valid: true };
}
