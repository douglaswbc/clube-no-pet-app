import { prisma } from "@/lib/prisma";
import { getUserEntitlements, hasFeature } from "@/lib/entitlements";
import { sendAdminAlert } from "@/lib/alerts";
import { dispatchNotification } from "@/lib/notifications";
import { parseDateAsUtcMidnight, todayInSaoPaulo } from "@/lib/sao-paulo-date";

export interface ReminderRunResult {
  ok: boolean;
  error?: string;
  runId: string;
  checkedDate: string;
  checked: number;
  eligible: number;
  sentNotifications: number;
  failedSubscriptions: number;
  remindersMarkedNotified: number;
}

function buildReminderMessage(
  petName: string,
  category: string,
  title: string,
  diffDays: number
): string {
  const detail = title && title !== category ? `${category} (${title})` : category;
  if (diffDays === 0) {
    return `🐾 Clube Nó Pet: Hoje é dia de ${detail} do ${petName}!`;
  }
  if (diffDays === 1) {
    return `🐾 Clube Nó Pet: Amanhã é dia de ${detail} do ${petName}!`;
  }
  if (diffDays > 1) {
    return `🐾 Clube Nó Pet: Em ${diffDays} dias é dia de ${detail} do ${petName}!`;
  }
  return `🐾 Clube Nó Pet: Lembrete pendente de ${detail} do ${petName}!`;
}

/**
 * Avisa a equipe quando a verificação falha ou quando todos os envios de uma
 * execução falham. Repetições em até 6 horas são agrupadas em um único e-mail.
 */
async function alertIfNeeded(result: ReminderRunResult) {
  const shouldAlert = !result.ok ||
    (result.eligible > 0 && result.sentNotifications === 0 && result.failedSubscriptions > 0);
  if (!shouldAlert) return;

  try {
    const recentFailure = await prisma.reminderRun.findFirst({
      where: {
        id: { not: result.runId },
        startedAt: { gte: new Date(Date.now() - 6 * 60 * 60 * 1000) },
        ok: false,
      },
      select: { id: true },
    });
    if (recentFailure) return;
  } catch {
    // Sem a checagem de repetição, ainda vale avisar a equipe.
  }

  const detail = result.error ||
    `${result.failedSubscriptions} envios falharam e nenhuma notificação foi entregue.`;
  await sendAdminAlert(
    "Clube Nó Pet: falha na verificação de lembretes",
    [
      `Execução ${result.runId} (${result.checkedDate}) registrou um problema.`,
      `Verificados: ${result.checked} · Elegíveis: ${result.eligible} · Enviados: ${result.sentNotifications} · Falhas: ${result.failedSubscriptions}`,
      `Detalhe: ${detail}`,
      "Abra o painel em /admin, aba Operações, para ver o histórico completo.",
    ].join("\n")
  );
}

/**
 * Verifica os lembretes pendentes e envia as notificações push.
 * Cada execução fica registrada em ReminderRun para acompanhamento no painel.
 */
export async function runReminders(trigger: "cron" | "admin"): Promise<ReminderRunResult> {
  const checkedDate = todayInSaoPaulo();
  const run = await prisma.reminderRun.create({
    data: { trigger, checkedDate },
  });

  const finish = async (result: Omit<ReminderRunResult, "runId">): Promise<ReminderRunResult> => {
    const { ok, error, ...counts } = result;
    await prisma.reminderRun.update({
      where: { id: run.id },
      data: {
        finishedAt: new Date(),
        ok,
        error: error?.slice(0, 500) ?? "",
        checked: counts.checked,
        eligible: counts.eligible,
        sentNotifications: counts.sentNotifications,
        failedSubscriptions: counts.failedSubscriptions,
        remindersMarked: counts.remindersMarkedNotified,
      },
    }).catch((updateError) => {
      console.error("Falha ao registrar a execução dos lembretes.", updateError);
    });
    const final = { ...result, runId: run.id };
    await alertIfNeeded(final);
    return final;
  };

  const todayUtc = parseDateAsUtcMidnight(checkedDate);
  if (!todayUtc) {
    return finish({
      ok: false,
      error: "Erro ao calcular a data atual.",
      checkedDate,
      checked: 0,
      eligible: 0,
      sentNotifications: 0,
      failedSubscriptions: 0,
      remindersMarkedNotified: 0,
    });
  }

  try {
    const pendingReminders = await prisma.healthReminder.findMany({
      where: { completed: false, notified: false },
      include: {
        pet: {
          include: {
            user: {
              include: {
                notificationPreferences: true,
              },
            },
          },
        },
      },
    });

    let eligible = 0;
    let sentNotifications = 0;
    let failedSubscriptions = 0;
    let remindersMarkedNotified = 0;
    const eligibleUsers = new Map<string, boolean>();

    for (const reminder of pendingReminders) {
      const dueUtc = parseDateAsUtcMidnight(reminder.nextDueDate);
      if (dueUtc === null) continue;

      const diffDays = Math.round((dueUtc - todayUtc) / 86_400_000);
      if (diffDays > reminder.notifyDaysBefore || diffDays < -7) continue;

      const { user } = reminder.pet;
      if (!user.legacyMember) {
        let allowed = eligibleUsers.get(user.id);
        if (allowed === undefined) {
          const entitlements = await getUserEntitlements(user);
          allowed = hasFeature(entitlements, "pet.reminders") && hasFeature(entitlements, "notification.push");
          eligibleUsers.set(user.id, allowed);
        }
        if (!allowed) continue;
      }
      eligible += 1;

      const detail = buildReminderMessage(
        reminder.pet.name,
        reminder.category,
        reminder.title,
        diffDays
      );
      const link = "/app?tab=saude";
      const result = await dispatchNotification({
        userId: user.id,
        category: "health",
        kind: "transactional",
        templateKey: "health_reminder",
        title: "🐾 Clube Nó Pet — Lembrete de Saúde",
        body: detail,
        url: link,
        dedupeKey: `health-reminder:${reminder.id}`,
        pushTag: `reminder-${reminder.id}`,
        source: "health_reminder",
        variables: {
          nome: user.nome,
          email: user.email,
          pet: reminder.pet.name,
          detalhe: detail,
          link,
        },
      });
      sentNotifications += result.delivered.length;
      failedSubscriptions += result.failed.length;

      if (result.delivered.length > 0) {
        await prisma.healthReminder.update({
          where: { id: reminder.id },
          data: { notified: true },
        });
        remindersMarkedNotified += 1;
      }
    }

    return finish({
      ok: true,
      checkedDate,
      checked: pendingReminders.length,
      eligible,
      sentNotifications,
      failedSubscriptions,
      remindersMarkedNotified,
    });
  } catch (error) {
    console.error("Falha ao verificar os lembretes.", error);
    return finish({
      ok: false,
      error: "Não foi possível concluir a verificação dos lembretes.",
      checkedDate,
      checked: 0,
      eligible: 0,
      sentNotifications: 0,
      failedSubscriptions: 0,
      remindersMarkedNotified: 0,
    });
  }
}
