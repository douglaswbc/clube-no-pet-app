import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { reminderToIcs } from "@/lib/reminders";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  const { id } = await context.params;
  const reminder = await prisma.healthReminder.findFirst({
    where: { id, pet: { userId: user.id } },
    include: { pet: { select: { name: true } } },
  });
  if (!reminder) return NextResponse.json({ error: "Lembrete não encontrado." }, { status: 404 });

  const ics = reminderToIcs({
    id: reminder.id,
    title: reminder.title,
    category: reminder.category,
    nextDueDate: reminder.nextDueDate,
    notifyDaysBefore: reminder.notifyDaysBefore,
    notes: reminder.notes,
    petName: reminder.pet.name,
  });
  const safeName = reminder.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "lembrete";

  return new NextResponse(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeName}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
