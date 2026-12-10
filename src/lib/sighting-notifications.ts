import { prisma } from "@/lib/prisma";
import { ensureVapidConfigured, webpush } from "@/lib/push";
import { sightingNotificationPayload } from "@/lib/pet-sighting";

interface SubscriptionRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface SightingNotificationResult {
  sent: boolean;
  delivered: number;
  failed: number;
  skipped?: "no_preference" | "no_subscriptions" | "push_disabled" | "pet_not_found";
}

/**
 * Envia o aviso de avistamento para o tutor principal e para os tutores
 * vinculados a uma conta do Clube. Uma falha aqui nunca desfaz o registro da
 * localização: o chamador só usa o resultado para marcar notificationSentAt.
 */
export async function sendSightingNotification({
  petId,
  sightingId,
  kind,
}: {
  petId: string;
  sightingId: string;
  kind: "view" | "location";
}): Promise<SightingNotificationResult> {
  const pet = await prisma.pet.findUnique({
    where: { id: petId },
    select: {
      id: true,
      name: true,
      lostMode: true,
      notifySightingViews: true,
      notifySightingLocations: true,
      notifySightingLostMode: true,
      user: {
        select: {
          pushSubscriptions: { select: { id: true, endpoint: true, p256dh: true, auth: true } },
        },
      },
      tutors: {
        where: { userId: { not: null } },
        select: {
          user: {
            select: {
              pushSubscriptions: { select: { id: true, endpoint: true, p256dh: true, auth: true } },
            },
          },
        },
      },
    },
  });

  if (!pet) return { sent: false, delivered: 0, failed: 0, skipped: "pet_not_found" };

  const payload = sightingNotificationPayload({
    petId: pet.id,
    petName: pet.name,
    sightingId,
    kind,
    lostMode: pet.lostMode,
    notifyViews: pet.notifySightingViews,
    notifyLocations: pet.notifySightingLocations,
    notifyLostMode: pet.notifySightingLostMode,
  });
  if (!payload) return { sent: false, delivered: 0, failed: 0, skipped: "no_preference" };

  const subscriptions = new Map<string, SubscriptionRow>();
  for (const subscription of pet.user.pushSubscriptions) {
    subscriptions.set(subscription.endpoint, subscription);
  }
  for (const tutor of pet.tutors) {
    for (const subscription of tutor.user?.pushSubscriptions ?? []) {
      subscriptions.set(subscription.endpoint, subscription);
    }
  }

  if (subscriptions.size === 0) {
    return { sent: false, delivered: 0, failed: 0, skipped: "no_subscriptions" };
  }
  if (!(await ensureVapidConfigured())) {
    return { sent: false, delivered: 0, failed: 0, skipped: "push_disabled" };
  }

  const message = JSON.stringify(payload);
  let delivered = 0;
  let failed = 0;

  for (const subscription of subscriptions.values()) {
    try {
      await webpush.sendNotification(
        {
          endpoint: subscription.endpoint,
          keys: { p256dh: subscription.p256dh, auth: subscription.auth },
        },
        message
      );
      delivered += 1;
    } catch (error: unknown) {
      failed += 1;
      const statusCode =
        typeof error === "object" && error !== null && "statusCode" in error
          ? (error as { statusCode?: number }).statusCode
          : undefined;
      if (statusCode === 404 || statusCode === 410) {
        await prisma.pushSubscription.delete({ where: { id: subscription.id } }).catch(() => undefined);
      } else {
        console.error("Erro ao enviar notificação de avistamento.", error);
      }
    }
  }

  return { sent: delivered > 0, delivered, failed };
}
