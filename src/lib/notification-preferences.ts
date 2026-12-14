import { prisma } from "@/lib/prisma";

/**
 * Preferências de notificação por categoria e canal.
 *
 * Regras de negócio:
 * - `security` é sempre ativa: avisos de acesso, senha e sessões não podem ser
 *   silenciados pelo tutor.
 * - `health`, `sighting` e `benefits` têm padrões definidos pelo produto.
 * - `marketing` é opt-in: o padrão é desativado e só muda com ação explícita.
 * - Canais ainda não integrados (e-mail/WhatsApp transacionais) guardam a
 *   escolha do tutor, mas o envio real depende de provedor configurado.
 */

export const notificationCategories = ["security", "health", "sighting", "subscription", "support", "benefits", "marketing"] as const;
export type NotificationCategory = (typeof notificationCategories)[number];

export const notificationChannels = ["push", "email", "whatsapp", "inapp"] as const;
export type NotificationChannel = (typeof notificationChannels)[number];

export const notificationCategoryLabels: Record<NotificationCategory, string> = {
  security: "Segurança da conta",
  health: "Saúde do pet",
  sighting: "Localizações e avistamentos",
  subscription: "Assinatura e cobrança",
  support: "Atendimento e suporte",
  benefits: "Benefícios e parceiros",
  marketing: "Novidades e ofertas",
};

export const notificationCategoryDescriptions: Record<NotificationCategory, string> = {
  security: "Entradas, senha, sessões e alterações sensíveis. Sempre ativo por segurança.",
  health: "Lembretes de vacinas, consultas, medicamentos e pesos.",
  sighting: "Avisos quando alguém acessa a identificação do pet ou compartilha uma localização.",
  subscription: "Renovações, falhas de cobrança e mudanças no plano contratado.",
  support: "Respostas e atualizações dos seus chamados de atendimento.",
  benefits: "Resgates, códigos e novidades dos parceiros do Clube.",
  marketing: "Comunicações promocionais. Requer opt-in explícito.",
};

export const notificationChannelLabels: Record<NotificationChannel, string> = {
  push: "Notificação no app",
  email: "E-mail",
  whatsapp: "WhatsApp",
  inapp: "Avisos internos",
};

const defaults: Record<NotificationCategory, Record<NotificationChannel, boolean>> = {
  security: { push: true, email: true, whatsapp: true, inapp: true },
  health: { push: true, email: false, whatsapp: false, inapp: true },
  sighting: { push: true, email: false, whatsapp: false, inapp: true },
  subscription: { push: true, email: true, whatsapp: false, inapp: true },
  support: { push: true, email: true, whatsapp: false, inapp: true },
  benefits: { push: false, email: true, whatsapp: false, inapp: true },
  marketing: { push: false, email: false, whatsapp: false, inapp: false },
};

export type NotificationPreferenceMatrix = Record<NotificationCategory, Record<NotificationChannel, boolean>>;

export interface NotificationPreferenceInput {
  category: string;
  channel: string;
  enabled: boolean;
}

export function isNotificationCategory(value: string): value is NotificationCategory {
  return (notificationCategories as readonly string[]).includes(value);
}

export function isNotificationChannel(value: string): value is NotificationChannel {
  return (notificationChannels as readonly string[]).includes(value);
}

export function isLockedNotificationCategory(category: NotificationCategory) {
  return category === "security";
}

export function defaultNotificationPreferences(): NotificationPreferenceMatrix {
  return notificationCategories.reduce((matrix, category) => {
    matrix[category] = { ...defaults[category] };
    return matrix;
  }, {} as NotificationPreferenceMatrix);
}

type PreferenceRow = { category: string; channel: string; enabled: boolean };

export function preferenceMatrixFromRows(rows: PreferenceRow[]): NotificationPreferenceMatrix {
  const matrix = defaultNotificationPreferences();
  for (const row of rows) {
    if (!isNotificationCategory(row.category) || !isNotificationChannel(row.channel)) continue;
    matrix[row.category][row.channel] = row.enabled;
  }
  for (const category of notificationCategories) {
    if (isLockedNotificationCategory(category)) {
      for (const channel of notificationChannels) matrix[category][channel] = true;
    }
  }
  return matrix;
}

export async function getNotificationPreferences(userId: string): Promise<NotificationPreferenceMatrix> {
  const rows = await prisma.notificationPreference.findMany({
    where: { userId },
    select: { category: true, channel: true, enabled: true },
  });
  return preferenceMatrixFromRows(rows);
}

/**
 * Consulta pontual usada por envios de notificação. Ausência de registro usa o
 * padrão do produto para a categoria/canal.
 */
export async function isNotificationEnabled(
  userId: string,
  category: NotificationCategory,
  channel: NotificationChannel
): Promise<boolean> {
  if (isLockedNotificationCategory(category)) return true;
  const row = await prisma.notificationPreference.findUnique({
    where: { userId_category_channel: { userId, category, channel } },
    select: { enabled: true },
  });
  return row ? row.enabled : defaults[category][channel];
}

/**
 * Variante sem consulta ao banco para fluxos que já carregaram as preferências
 * junto do usuário (ex.: envio em lote de lembretes e avistamentos).
 */
export function pushEnabledForRows(
  rows: PreferenceRow[] | undefined,
  category: NotificationCategory
): boolean {
  if (isLockedNotificationCategory(category)) return true;
  const row = rows?.find((item) => item.category === category && item.channel === "push");
  return row ? row.enabled : defaults[category].push;
}

/**
 * Salva apenas as combinações enviadas. Categorias bloqueadas são ignoradas e
 * marketing é sempre opt-in (o padrão não é alterado por um simples "salvar").
 */
export async function saveNotificationPreferences(
  userId: string,
  updates: NotificationPreferenceInput[]
): Promise<NotificationPreferenceMatrix> {
  const normalized = new Map<string, NotificationPreferenceInput>();
  for (const update of updates) {
    if (!isNotificationCategory(update.category) || !isNotificationChannel(update.channel)) continue;
    if (isLockedNotificationCategory(update.category)) continue;
    normalized.set(`${update.category}:${update.channel}`, update);
  }

  if (normalized.size === 0) return getNotificationPreferences(userId);

  await prisma.$transaction(
    [...normalized.values()].map((update) =>
      prisma.notificationPreference.upsert({
        where: {
          userId_category_channel: {
            userId,
            category: update.category,
            channel: update.channel,
          },
        },
        update: { enabled: update.enabled, source: "user" },
        create: {
          userId,
          category: update.category,
          channel: update.channel,
          enabled: update.enabled,
          source: "user",
        },
      })
    )
  );

  return getNotificationPreferences(userId);
}
