import { prisma } from "@/lib/prisma";
import { sightingNotificationPayload } from "@/lib/pet-sighting";
import { getUserEntitlements, hasFeature } from "@/lib/entitlements";
import { dispatchNotification } from "@/lib/notifications";

interface RecipientUser {
  id: string;
  nome: string;
  email: string;
  legacyMember: boolean;
}

export interface SightingNotificationResult {
  sent: boolean;
  delivered: number;
  failed: number;
  skipped?: "no_preference" | "no_subscriptions" | "push_disabled" | "pet_not_found";
}

/**
 * Envia o aviso de avistamento para o tutor principal e para os tutores
 * vinculados a uma conta do Clube. O serviço central decide push, e-mail e
 * aviso interno conforme as preferências e mantém o histórico de tentativas.
 * Uma falha aqui nunca desfaz o registro da localização.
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
      user: { select: { id: true, nome: true, email: true, legacyMember: true } },
      tutors: {
        where: { userId: { not: null } },
        select: {
          user: { select: { id: true, nome: true, email: true, legacyMember: true } },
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

  const recipients = new Map<string, RecipientUser>([[pet.user.id, pet.user]]);
  for (const { user } of pet.tutors) if (user) recipients.set(user.id, user);

  let delivered = 0;
  let failed = 0;

  for (const user of recipients.values()) {
    if (!user.legacyMember && !hasFeature(await getUserEntitlements(user), "notification.push")) continue;
    const result = await dispatchNotification({
      userId: user.id,
      category: "sighting",
      kind: "transactional",
      templateKey: "sighting",
      title: payload.title,
      body: payload.body,
      url: payload.url,
      dedupeKey: `sighting:${sightingId}:${kind}:${user.id}`,
      pushTag: payload.tag,
      source: `sighting_${kind}`,
      variables: {
        nome: user.nome,
        email: user.email,
        pet: pet.name,
        detalhe: payload.body,
        link: payload.url,
      },
    });
    delivered += result.delivered.length;
    failed += result.failed.length;
  }

  if (delivered > 0) return { sent: true, delivered, failed };
  return { sent: false, delivered, failed, skipped: "no_subscriptions" };
}
