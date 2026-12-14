import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  unreadNotificationCount,
} from "@/lib/notifications";

export const dynamic = "force-dynamic";

const updateSchema = z
  .object({
    id: z.string().trim().max(64).optional(),
    all: z.boolean().optional(),
  })
  .refine((value) => Boolean(value.id) || value.all === true, {
    message: "Informe o aviso ou marque todos como lidos.",
  });

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  const [items, unread] = await Promise.all([
    listNotifications(user.id, 30),
    unreadNotificationCount(user.id),
  ]);
  return NextResponse.json(
    { items, unread },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }

  if (parsed.data.all) await markAllNotificationsRead(user.id);
  else if (parsed.data.id) await markNotificationRead(user.id, parsed.data.id);

  const unread = await unreadNotificationCount(user.id);
  return NextResponse.json({ ok: true, unread }, { headers: { "Cache-Control": "private, no-store" } });
}
