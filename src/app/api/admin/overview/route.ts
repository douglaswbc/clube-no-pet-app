import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { hotmartConfig, hotmartProvider, hotmartWebhookPath } from "@/lib/hotmart";
import { prisma } from "@/lib/prisma";
import { todayInSaoPaulo } from "@/lib/sao-paulo-date";

export async function GET() {
  if (!(await getAdminSession("overview.read"))) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }

  const now = new Date();
  const inThirtyDays = new Date(now.getTime() - 30 * 86_400_000);
  const inSevenDays = new Date(now.getTime() + 7 * 86_400_000);
  const today = todayInSaoPaulo();
  const inSevenDaysDate = todayInSaoPaulo(new Date(now.getTime() + 7 * 86_400_000));

  const [
    usersTotal,
    usersNew,
    usersWithoutPassword,
    usersManual,
    usersBlocked,
    subscriptionsActive,
    subscriptionsExpiring,
    subscriptionsPending,
    subscriptionsCanceled,
    subscriptionsRefunded,
    petsTotal,
    petsLost,
    remindersPending,
    remindersOverdue,
    remindersNextSevenDays,
    remindersWithoutPush,
    pushDevices,
    activeSessions,
    lastEvent,
    lastRun,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: inThirtyDays } } }),
    prisma.user.count({ where: { passwordHash: null } }),
    prisma.user.count({ where: { accessOverride: "allowed" } }),
    prisma.user.count({ where: { accessOverride: "blocked" } }),
    prisma.billingSubscription.count({
      where: { provider: hotmartProvider, status: "active", paidUntil: { gt: now } },
    }),
    prisma.billingSubscription.count({
      where: { provider: hotmartProvider, status: "active", paidUntil: { gt: now, lte: inSevenDays } },
    }),
    prisma.billingSubscription.count({
      where: { provider: hotmartProvider, status: { in: ["pending", "past_due"] } },
    }),
    prisma.billingSubscription.count({
      where: { provider: hotmartProvider, status: "canceled" },
    }),
    prisma.billingSubscription.count({
      where: { provider: hotmartProvider, status: "refunded" },
    }),
    prisma.pet.count(),
    prisma.pet.count({ where: { lostMode: true } }),
    prisma.healthReminder.count({ where: { completed: false } }),
    prisma.healthReminder.count({
      where: { completed: false, nextDueDate: { lt: today } },
    }),
    prisma.healthReminder.count({
      where: { completed: false, nextDueDate: { gte: today, lte: inSevenDaysDate } },
    }),
    prisma.healthReminder.count({
      where: {
        completed: false,
        pet: { user: { pushSubscriptions: { none: {} } } },
      },
    }),
    prisma.pushSubscription.count(),
    prisma.userSession.count({
      where: { revokedAt: null, expiresAt: { gt: now } },
    }),
    prisma.billingEvent.findFirst({
      where: { provider: hotmartProvider },
      orderBy: { receivedAt: "desc" },
      select: { type: true, receivedAt: true },
    }),
    prisma.reminderRun.findFirst({
      orderBy: { startedAt: "desc" },
      select: {
        id: true,
        trigger: true,
        startedAt: true,
        finishedAt: true,
        checkedDate: true,
        checked: true,
        eligible: true,
        sentNotifications: true,
        failedSubscriptions: true,
        remindersMarked: true,
        ok: true,
        error: true,
      },
    }),
  ]);

  const config = hotmartConfig();

  return NextResponse.json({
    generatedAt: now.toISOString(),
    users: {
      total: usersTotal,
      newLast30Days: usersNew,
      withoutPassword: usersWithoutPassword,
      manualAllowed: usersManual,
      blocked: usersBlocked,
    },
    subscriptions: {
      active: subscriptionsActive,
      expiringSoon: subscriptionsExpiring,
      pendingOrExpired: subscriptionsPending,
      canceled: subscriptionsCanceled,
      refunded: subscriptionsRefunded,
    },
    pets: { total: petsTotal, lost: petsLost },
    reminders: {
      pending: remindersPending,
      overdue: remindersOverdue,
      nextSevenDays: remindersNextSevenDays,
      withoutPush: remindersWithoutPush,
    },
    pushDevices,
    activeSessions,
    lastEvent,
    lastRun,
    hotmartConfigured: Boolean(config),
    webhookPath: hotmartWebhookPath,
  }, { headers: { "Cache-Control": "no-store" } });
}
