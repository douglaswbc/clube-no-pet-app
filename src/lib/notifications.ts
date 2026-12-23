import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { ensureVapidConfigured, webpush } from "@/lib/push";
import { emailConfigured, sendTransactionalEmail } from "@/lib/email-delivery";
import {
  emailTemplateDefinition,
  maskEmail,
  maskPhone,
  renderEmailTemplate,
} from "@/lib/email-templates";
import {
  notificationChannels,
  preferenceMatrixFromRows,
  isNotificationCategory,
  isNotificationChannel,
  type NotificationCategory,
  type NotificationChannel,
} from "@/lib/notification-preferences";
import { sendWhatsAppTemplate, whatsappConfigured } from "@/lib/whatsapp";
import { getLegalSettings } from "@/lib/legal";
import { resolveSiteUrl } from "@/lib/site";

export type NotificationKind = "transactional" | "promotional" | "essential";
export type NotificationStatus =
  | "pending"
  | "sent"
  | "delivered"
  | "failed"
  | "skipped"
  | "suppressed"
  | "rate_limited"
  | "budget_exceeded";

export interface NotificationDispatchInput {
  userId: string;
  category: NotificationCategory;
  kind?: NotificationKind;
  templateKey?: string;
  title?: string;
  body?: string;
  url?: string;
  emailSubject?: string;
  emailText?: string;
  /** Canais explícitos. Sem esta lista, usa todos os habilitados pelo tutor. */
  channels?: NotificationChannel[];
  /** Chave estável para impedir duplicidade (ex.: `reminder:<id>`). */
  dedupeKey?: string;
  /** Tag do Web Push; por padrão deriva da categoria. */
  pushTag?: string;
  /** Variáveis permitidas para o modelo de e-mail. */
  variables?: Record<string, string | number | null | undefined>;
  /** Template aprovado no WhatsApp e parâmetros do corpo. */
  whatsapp?: { template: string; parameters?: string[]; language?: string };
  source?: string;
  metadata?: Record<string, unknown>;
}

export interface ChannelResult {
  channel: NotificationChannel;
  status: NotificationStatus;
  error?: string;
}

export interface NotificationDispatchResult {
  delivered: ChannelResult[];
  skipped: ChannelResult[];
  failed: ChannelResult[];
}

const dayMs = 24 * 60 * 60 * 1000;

const dailyLimits: Record<NotificationChannel, number> = {
  push: 50,
  email: 20,
  whatsapp: 3,
  inapp: 50,
};

function isPromotional(kind: NotificationKind) {
  return kind === "promotional";
}

function jsonMetadata(value: Record<string, unknown> | undefined) {
  try {
    return JSON.stringify(value ?? {}).slice(0, 2000);
  } catch {
    return "{}";
  }
}

function parseMetadata(value: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

async function notificationUser(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      nome: true,
      whatsappPhone: true,
      whatsappOptInAt: true,
      pushSubscriptions: { select: { id: true, endpoint: true, p256dh: true, auth: true } },
      notificationPreferences: {
        select: { category: true, channel: true, enabled: true },
      },
    },
  });
}

function channelEnabled(
  input: NotificationDispatchInput,
  matrix: ReturnType<typeof preferenceMatrixFromRows>,
  channel: NotificationChannel
) {
  if (input.kind === "essential") return true;
  if (isPromotional(input.kind ?? "transactional") && input.category !== "marketing") return false;
  return matrix[input.category][channel];
}

async function recentChannelCount(userId: string, channel: NotificationChannel) {
  return prisma.notificationLog.count({
    where: {
      userId,
      channel,
      status: { in: ["sent", "delivered"] },
      createdAt: { gte: new Date(Date.now() - dayMs) },
    },
  });
}

async function createLog(input: {
  userId: string;
  channel: NotificationChannel;
  category: NotificationCategory;
  kind: NotificationKind;
  template: string;
  title: string;
  body: string;
  url: string;
  status: NotificationStatus;
  provider?: string;
  recipient?: string;
  error?: string;
  costCents?: number;
  idempotencyKey?: string;
  metadata?: string;
}): Promise<{ id: string } | null> {
  try {
    return await prisma.notificationLog.create({
      data: {
        userId: input.userId,
        channel: input.channel,
        category: input.category,
        kind: input.kind,
        template: input.template,
        title: input.title.slice(0, 300),
        body: input.body.slice(0, 10_000),
        url: input.url.slice(0, 1000),
        status: input.status,
        provider: input.provider ?? "",
        recipient: input.recipient ?? "",
        error: input.error?.slice(0, 500) ?? "",
        costCents: input.costCents ?? 0,
        idempotencyKey: input.idempotencyKey,
        metadata: input.metadata ?? "{}",
        sentAt: input.status === "sent" || input.status === "delivered" ? new Date() : null,
        deliveredAt: input.status === "delivered" ? new Date() : null,
      },
      select: { id: true },
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return null;
    }
    throw error;
  }
}

async function finishLog(
  id: string,
  status: NotificationStatus,
  data: {
    provider?: string;
    providerMessageId?: string;
    error?: string;
    costCents?: number;
  } = {}
) {
  await prisma.notificationLog.update({
    where: { id },
    data: {
      status,
      provider: data.provider ?? undefined,
      providerMessageId: data.providerMessageId ?? undefined,
      error: data.error?.slice(0, 500) ?? "",
      costCents: data.costCents,
      sentAt: status === "sent" || status === "delivered" ? new Date() : undefined,
      deliveredAt: status === "delivered" ? new Date() : undefined,
    },
  });
}

async function resolveEmailTemplate(key: string) {
  const definition = emailTemplateDefinition(key);
  if (!definition) return null;
  const row = await prisma.emailTemplate.findUnique({ where: { key } });
  if (row && row.active) return { ...definition, subject: row.subject, body: row.body };
  return definition;
}

/** Custo por mensagem: configuração do painel primeiro, ambiente como fallback. */
async function whatsappCostCents() {
  try {
    const settings = await prisma.legalSettings.findUnique({
      where: { id: "default" },
      select: { whatsappCostCents: true },
    });
    if (settings && settings.whatsappCostCents > 0) return Math.round(settings.whatsappCostCents);
  } catch {
    // Sem banco disponível, usa o fallback do ambiente.
  }
  const configured = Number(process.env.WHATSAPP_COST_CENTS || 0);
  return Number.isFinite(configured) && configured > 0 ? Math.round(configured) : 0;
}

/** Orçamento mensal: configuração do painel primeiro, ambiente como fallback. */
async function whatsappMonthlyBudgetCents() {
  try {
    const settings = await prisma.legalSettings.findUnique({
      where: { id: "default" },
      select: { whatsappMonthlyBudgetCents: true },
    });
    if (settings && settings.whatsappMonthlyBudgetCents > 0) return Math.round(settings.whatsappMonthlyBudgetCents);
  } catch {
    // Sem banco disponível, usa o fallback do ambiente.
  }
  const configured = Number(process.env.WHATSAPP_MONTHLY_BUDGET_CENTS || 0);
  return Number.isFinite(configured) && configured > 0 ? Math.round(configured) : 0;
}

async function whatsappBudgetExceeded(costCents: number) {
  if (costCents <= 0) return false;
  const budget = await whatsappMonthlyBudgetCents();
  if (budget <= 0) return false;
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const sent = await prisma.notificationLog.count({
    where: {
      channel: "whatsapp",
      status: { in: ["sent", "delivered"] },
      createdAt: { gte: monthStart },
    },
  });
  return sent * costCents + costCents > budget;
}

async function sendPush(
  input: NotificationDispatchInput,
  user: NonNullable<Awaited<ReturnType<typeof notificationUser>>>,
  content: { title: string; body: string; url: string }
) {
  if (user.pushSubscriptions.length === 0) return { status: "skipped" as const, error: "Sem dispositivo inscrito." };
  if (!(await ensureVapidConfigured())) return { status: "skipped" as const, error: "Web Push não configurado." };

  const payload = JSON.stringify({
    title: content.title,
    body: content.body,
    url: content.url,
    tag: input.pushTag || `${input.category}-${input.dedupeKey || randomUUID()}`,
  });
  let delivered = 0;
  for (const subscription of user.pushSubscriptions) {
    try {
      await webpush.sendNotification(
        { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
        payload
      );
      delivered += 1;
    } catch (error: unknown) {
      const statusCode =
        typeof error === "object" && error !== null && "statusCode" in error
          ? (error as { statusCode?: number }).statusCode
          : undefined;
      if (statusCode === 404 || statusCode === 410) {
        await prisma.pushSubscription.delete({ where: { id: subscription.id } }).catch(() => undefined);
      } else {
        console.error("Erro ao enviar notificação push.", error);
      }
    }
  }
  if (delivered > 0) return { status: "sent" as const };
  return { status: "failed" as const, error: "Nenhum dispositivo recebeu a notificação." };
}

async function sendEmail(
  user: NonNullable<Awaited<ReturnType<typeof notificationUser>>>,
  content: { subject: string; text: string },
  idempotencyKey?: string
) {
  if (!user.email) return { status: "skipped" as const, error: "Conta sem e-mail." };
  if (!(await emailConfigured())) return { status: "skipped" as const, error: "E-mail não configurado." };
  const result = await sendTransactionalEmail({
    to: user.email,
    subject: content.subject,
    text: content.text,
    idempotencyKey: idempotencyKey ? `clube-notification/${idempotencyKey}` : undefined,
  });
  if (result.sent) {
    return { status: "sent" as const, providerMessageId: result.providerMessageId };
  }
  if (result.skipped === "not_configured") return { status: "skipped" as const, error: "E-mail não configurado." };
  return { status: "failed" as const, error: result.error || "Falha no envio de e-mail." };
}

async function sendWhatsApp(
  input: NotificationDispatchInput,
  user: NonNullable<Awaited<ReturnType<typeof notificationUser>>>,
  costCents: number
) {
  if (!(await whatsappConfigured())) return { status: "skipped" as const, error: "WhatsApp não configurado." };
  if (!user.whatsappPhone || !user.whatsappOptInAt) {
    return { status: "suppressed" as const, error: "Tutor sem opt-in de WhatsApp." };
  }
  if (!input.whatsapp?.template) {
    return { status: "skipped" as const, error: "Template de WhatsApp ausente." };
  }
  if (await whatsappBudgetExceeded(costCents)) {
    return { status: "budget_exceeded" as const, error: "Orçamento mensal de WhatsApp atingido." };
  }
  const result = await sendWhatsAppTemplate({
    to: user.whatsappPhone,
    template: input.whatsapp.template,
    language: input.whatsapp.language,
    bodyParameters: (input.whatsapp.parameters ?? []).map((value) => String(value).slice(0, 300)),
  });
  if (result.sent) return { status: "sent" as const };
  if (result.skipped === "not_configured") return { status: "skipped" as const, error: "WhatsApp não configurado." };
  if (result.skipped === "invalid_recipient") return { status: "suppressed" as const, error: "Telefone inválido." };
  return { status: "failed" as const, error: result.error || "Falha no envio de WhatsApp." };
}

/**
 * Centraliza a decisão de canal e registra cada tentativa. Uma falha em um canal
 * nunca impede os demais. Canais promocionais só são enviados com opt-in.
 */
export async function dispatchNotification(
  input: NotificationDispatchInput
): Promise<NotificationDispatchResult> {
  const result: NotificationDispatchResult = { delivered: [], skipped: [], failed: [] };
  if (!isNotificationCategory(input.category)) {
    result.skipped.push({ channel: "inapp", status: "suppressed", error: "Categoria inválida." });
    return result;
  }
  const kind = input.kind ?? "transactional";
  const user = await notificationUser(input.userId);
  if (!user) {
    result.skipped.push({ channel: "inapp", status: "suppressed", error: "Conta não encontrada." });
    return result;
  }

  const matrix = preferenceMatrixFromRows(user.notificationPreferences);
  const requested = input.channels?.filter(isNotificationChannel) ?? [...notificationChannels];
  const definition = input.templateKey ? await resolveEmailTemplate(input.templateKey) : null;
  const variables = input.variables ?? {};
  const title = (input.title || definition?.subject || "Clube Nó Pet").slice(0, 300);
  const body = (input.body || (definition ? renderEmailTemplate(definition.body, variables) : "")).slice(0, 10_000);
  const url = (input.url || "/app").slice(0, 1000);
  const emailSubject = (input.emailSubject || definition?.subject || title).slice(0, 200);
  // E-mails são lidos fora do site: links relativos quebram. O restante dos
  // canais continua usando caminhos relativos, que funcionam no app e no push.
  const rawEmailLink = typeof variables.link === "string" && variables.link ? variables.link : url;
  const emailLink = requested.includes("email") && /^\//.test(rawEmailLink)
    ? `${resolveSiteUrl(await getLegalSettings())}${rawEmailLink}`
    : rawEmailLink;
  const emailVariables = emailLink === variables.link ? variables : { ...variables, link: emailLink };
  const emailText = (input.emailText || (definition ? renderEmailTemplate(definition.body, emailVariables) : body)).slice(0, 20_000);
  const costCents = await whatsappCostCents();
  const metadata = jsonMetadata({
    ...(input.metadata ?? {}),
    source: input.source ?? "",
    whatsappTemplate: input.whatsapp?.template ?? "",
    whatsappParameters: input.whatsapp?.parameters ?? [],
  });

  for (const channel of requested) {
    const idempotencyKey = input.dedupeKey ? `${input.dedupeKey}:${channel}` : undefined;

    if (!channelEnabled(input, matrix, channel)) {
      await createLog({
        userId: user.id, channel, category: input.category, kind, template: input.templateKey ?? "",
        title, body, url, status: "suppressed", error: "Preferência do tutor desativada.",
        idempotencyKey, metadata,
      });
      result.skipped.push({ channel, status: "suppressed", error: "Preferência do tutor desativada." });
      continue;
    }

    if (isPromotional(kind) && channel === "whatsapp" && !user.whatsappOptInAt) {
      await createLog({
        userId: user.id, channel, category: input.category, kind, template: input.templateKey ?? "",
        title, body, url, status: "suppressed", error: "Opt-in de WhatsApp ausente.",
        idempotencyKey, metadata,
      });
      result.skipped.push({ channel, status: "suppressed", error: "Opt-in de WhatsApp ausente." });
      continue;
    }

    if (kind !== "essential") {
      const limit = isPromotional(kind) ? 1 : dailyLimits[channel];
      if ((await recentChannelCount(user.id, channel)) >= limit) {
        await createLog({
          userId: user.id, channel, category: input.category, kind, template: input.templateKey ?? "",
          title, body, url, status: "rate_limited", error: "Limite diário do canal atingido.",
          idempotencyKey, metadata,
        });
        result.skipped.push({ channel, status: "rate_limited", error: "Limite diário do canal atingido." });
        continue;
      }
    }

    const recipient =
      channel === "email" ? maskEmail(user.email) :
      channel === "whatsapp" ? maskPhone(user.whatsappPhone) : "";
    const log = await createLog({
      userId: user.id, channel, category: input.category, kind, template: input.templateKey ?? "",
      title: channel === "email" ? emailSubject : title,
      body: channel === "email" ? emailText : body,
      url, status: "pending", provider: channel === "inapp" ? "internal" : "",
      recipient, idempotencyKey, metadata,
    });
    if (!log) {
      result.skipped.push({ channel, status: "suppressed", error: "Notificação duplicada." });
      continue;
    }

    if (channel === "inapp") {
      await prisma.notification.create({
        data: {
          userId: user.id,
          category: input.category,
          kind,
          title,
          body,
          url,
        },
      });
      await finishLog(log.id, "sent", { provider: "internal" });
      result.delivered.push({ channel, status: "sent" });
      continue;
    }

    if (channel === "push") {
      const sent = await sendPush(input, user, { title, body, url });
      await finishLog(log.id, sent.status, { provider: "web-push", error: sent.error });
      (sent.status === "sent" ? result.delivered : result.failed).push({ channel, status: sent.status, error: sent.error });
      continue;
    }

    if (channel === "email") {
      const sent = await sendEmail(user, { subject: emailSubject, text: emailText }, idempotencyKey);
      await finishLog(log.id, sent.status, {
        provider: "resend",
        providerMessageId: "providerMessageId" in sent ? sent.providerMessageId : "",
        error: sent.error,
      });
      (sent.status === "sent" ? result.delivered : sent.status === "failed" ? result.failed : result.skipped)
        .push({ channel, status: sent.status, error: sent.error });
      continue;
    }

    const sent = await sendWhatsApp(input, user, costCents);
    await finishLog(log.id, sent.status, {
      provider: "whatsapp-cloud",
      error: sent.error,
      costCents: sent.status === "sent" ? costCents : 0,
    });
    (sent.status === "sent" ? result.delivered : sent.status === "failed" ? result.failed : result.skipped)
      .push({ channel, status: sent.status, error: sent.error });
  }

  return result;
}

async function checkRetryAllowed(log: {
  userId: string;
  channel: string;
  category: string;
  kind: string;
}) {
  if (!isNotificationCategory(log.category) || !isNotificationChannel(log.channel)) return "Canal inválido.";
  if (log.kind === "essential") return "";
  const row = await prisma.notificationPreference.findUnique({
    where: {
      userId_category_channel: {
        userId: log.userId,
        category: log.category,
        channel: log.channel,
      },
    },
    select: { enabled: true },
  });
  if (row && !row.enabled) return "Preferência do tutor desativada.";
  if (log.kind === "promotional" && log.category !== "marketing") return "Categoria promocional inválida.";
  return "";
}

/** Reprocessa uma falha ou bloqueio temporário sem criar um novo registro. */
export async function retryNotificationLog(logId: string): Promise<{ ok: boolean; error?: string; status?: string }> {
  const log = await prisma.notificationLog.findUnique({
    where: { id: logId },
    include: {
      user: {
        select: {
          id: true,
          nome: true,
          email: true,
          whatsappPhone: true,
          whatsappOptInAt: true,
          pushSubscriptions: { select: { id: true, endpoint: true, p256dh: true, auth: true } },
        },
      },
    },
  });
  if (!log) return { ok: false, error: "Registro não encontrado." };
  if (!["failed", "rate_limited", "budget_exceeded", "skipped"].includes(log.status)) {
    return { ok: false, error: "Este registro não está em estado de reprocessamento." };
  }
  const blocked = await checkRetryAllowed(log);
  if (blocked) return { ok: false, error: blocked };

  await prisma.notificationLog.update({
    where: { id: log.id },
    data: { status: "pending", attempts: { increment: 1 }, error: "" },
  });

  const user = log.user;
  if (log.channel === "inapp") {
    await prisma.notification.create({
      data: { userId: user.id, category: log.category, kind: log.kind, title: log.title, body: log.body, url: log.url },
    });
    await finishLog(log.id, "sent", { provider: "internal" });
    return { ok: true, status: "sent" };
  }

  if (log.channel === "push") {
    const sent = await sendPush(
      {
        userId: user.id,
        category: log.category as NotificationCategory,
        kind: log.kind as NotificationKind,
        title: log.title,
        body: log.body,
        url: log.url,
        dedupeKey: log.idempotencyKey ?? undefined,
      },
      { ...user, notificationPreferences: [] },
      { title: log.title, body: log.body, url: log.url }
    );
    await finishLog(log.id, sent.status, { provider: "web-push", error: sent.error });
    return { ok: sent.status === "sent", status: sent.status, error: sent.error };
  }

  if (log.channel === "email") {
    const sent = await sendEmail(
      { ...user, notificationPreferences: [] },
      { subject: log.title, text: log.body },
      log.idempotencyKey ?? undefined
    );
    await finishLog(log.id, sent.status, {
      provider: "resend",
      providerMessageId: "providerMessageId" in sent ? sent.providerMessageId : "",
      error: sent.error,
    });
    return { ok: sent.status === "sent", status: sent.status, error: sent.error };
  }

  if (log.channel === "whatsapp") {
    const metadata = parseMetadata(log.metadata);
    const template = typeof metadata.whatsappTemplate === "string" ? metadata.whatsappTemplate : "";
    const parameters = Array.isArray(metadata.whatsappParameters)
      ? metadata.whatsappParameters.map((item) => String(item))
      : [];
    const sent = await sendWhatsApp(
      {
        userId: user.id,
        category: log.category as NotificationCategory,
        kind: log.kind as NotificationKind,
        title: log.title,
        body: log.body,
        url: log.url,
        whatsapp: { template, parameters },
      },
      { ...user, notificationPreferences: [] },
      await whatsappCostCents()
    );
    await finishLog(log.id, sent.status, {
      provider: "whatsapp-cloud",
      error: sent.error,
      costCents: sent.status === "sent" ? await whatsappCostCents() : 0,
    });
    return { ok: sent.status === "sent", status: sent.status, error: sent.error };
  }

  return { ok: false, error: "Canal desconhecido." };
}

export async function listNotifications(userId: string, limit = 20) {
  return prisma.notification.findMany({
    where: { userId, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
    orderBy: { createdAt: "desc" },
    take: Math.min(50, Math.max(1, limit)),
    select: { id: true, category: true, kind: true, title: true, body: true, url: true, readAt: true, createdAt: true },
  });
}

export async function unreadNotificationCount(userId: string) {
  return prisma.notification.count({
    where: { userId, readAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
  });
}

export async function markNotificationRead(userId: string, notificationId: string) {
  return prisma.notification.updateMany({
    where: { id: notificationId, userId },
    data: { readAt: new Date() },
  });
}

export async function markAllNotificationsRead(userId: string) {
  return prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
}
