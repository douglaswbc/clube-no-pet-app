import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureVapidConfigured, webpush } from "@/lib/push";

function getTodayDateStringInSaoPaulo(): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(new Date()); // YYYY-MM-DD
}

function parseDateAsUtcMidnight(dateStr: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return Date.UTC(year, month, day);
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

function isAuthorizedCron(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;

  const authHeader = request.headers.get("authorization");
  if (authHeader === `Bearer ${secret}`) return true;

  const headerSecret = request.headers.get("x-cron-secret");
  if (headerSecret === secret) return true;

  const querySecret = new URL(request.url).searchParams.get("secret");
  if (querySecret === secret) return true;

  return false;
}

async function handleCheckReminders(request: NextRequest) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  if (!ensureVapidConfigured()) {
    return NextResponse.json(
      { error: "Chaves VAPID não configuradas." },
      { status: 500 }
    );
  }

  const todayStr = getTodayDateStringInSaoPaulo();
  const todayUtc = parseDateAsUtcMidnight(todayStr);
  if (todayUtc === null) {
    return NextResponse.json(
      { error: "Erro ao calcular data atual." },
      { status: 500 }
    );
  }

  const pendingReminders = await prisma.healthReminder.findMany({
    where: {
      completed: false,
      notified: false,
    },
    include: {
      pet: {
        include: {
          user: {
            include: {
              pushSubscriptions: true,
            },
          },
        },
      },
    },
  });

  let eligibleCount = 0;
  let sentNotifications = 0;
  let failedSubscriptions = 0;
  let remindersMarkedNotified = 0;

  for (const reminder of pendingReminders) {
    const dueUtc = parseDateAsUtcMidnight(reminder.nextDueDate);
    if (dueUtc === null) continue;

    const diffDays = Math.round((dueUtc - todayUtc) / 86_400_000);
    if (diffDays > reminder.notifyDaysBefore || diffDays < -7) {
      continue;
    }

    eligibleCount += 1;
    const subscriptions = reminder.pet.user.pushSubscriptions;
    if (subscriptions.length === 0) {
      continue;
    }

    const bodyText = buildReminderMessage(
      reminder.pet.name,
      reminder.category,
      reminder.title,
      diffDays
    );

    const payload = JSON.stringify({
      title: "🐾 Clube Nó Pet — Lembrete de Saúde",
      body: bodyText,
      url: "/?tab=saude",
      tag: `reminder-${reminder.id}`,
    });

    let deliveredToAtLeastOne = false;

    for (const sub of subscriptions) {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          payload
        );
        sentNotifications += 1;
        deliveredToAtLeastOne = true;
      } catch (err: unknown) {
        failedSubscriptions += 1;
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? (err as { statusCode?: number }).statusCode
            : undefined;
        if (statusCode === 404 || statusCode === 410) {
          await prisma.pushSubscription.delete({ where: { id: sub.id } });
        } else {
          console.error("Cron push error:", err);
        }
      }
    }

    if (deliveredToAtLeastOne) {
      await prisma.healthReminder.update({
        where: { id: reminder.id },
        data: { notified: true },
      });
      remindersMarkedNotified += 1;
    }
  }

  return NextResponse.json({
    ok: true,
    checkedDate: todayStr,
    checked: pendingReminders.length,
    eligible: eligibleCount,
    sentNotifications,
    failedSubscriptions,
    remindersMarkedNotified,
  });
}

export async function GET(request: NextRequest) {
  return handleCheckReminders(request);
}

export async function POST(request: NextRequest) {
  return handleCheckReminders(request);
}
