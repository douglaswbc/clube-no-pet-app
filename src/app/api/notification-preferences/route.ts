import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import {
  getNotificationPreferences,
  notificationCategories,
  notificationChannelLabels,
  notificationCategoryDescriptions,
  notificationCategoryLabels,
  saveNotificationPreferences,
} from "@/lib/notification-preferences";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  preferences: z
    .array(
      z.object({
        category: z.string(),
        channel: z.string(),
        enabled: z.boolean(),
      })
    )
    .max(30),
});

function catalog() {
  return {
    categories: notificationCategories.map((category) => ({
      key: category,
      label: notificationCategoryLabels[category],
      description: notificationCategoryDescriptions[category],
    })),
    channels: Object.entries(notificationChannelLabels).map(([key, label]) => ({ key, label })),
  };
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  const preferences = await getNotificationPreferences(user.id);
  return NextResponse.json(
    { preferences, ...catalog() },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Preferências inválidas." }, { status: 400 });
  }
  const preferences = await saveNotificationPreferences(user.id, parsed.data.preferences);
  return NextResponse.json(
    { preferences, ...catalog() },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
