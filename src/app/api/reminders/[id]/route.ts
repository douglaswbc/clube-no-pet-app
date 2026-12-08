import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { addRecurrence, isRecurrenceUnit } from "@/lib/reminders";

const petSelect = { pet: { select: { id: true, name: true, species: true } } } as const;

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.healthReminder.findFirst({
    where: {
      id,
      pet: { userId: user.id },
    },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Lembrete não encontrado." },
      { status: 404 }
    );
  }

  try {
    const body = await request.json();
    const nextDueDate =
      typeof body.nextDueDate === "string"
        ? body.nextDueDate.trim()
        : existing.nextDueDate;
    const notifyDaysBefore =
      typeof body.notifyDaysBefore === "number"
        ? Math.max(0, Math.min(30, Math.floor(body.notifyDaysBefore)))
        : existing.notifyDaysBefore;
    const recurrence = isRecurrenceUnit(body.recurrence)
      ? body.recurrence
      : isRecurrenceUnit(existing.recurrence)
        ? existing.recurrence
        : "none";
    const recurrenceDays =
      typeof body.recurrenceDays === "number"
        ? Math.max(0, Math.min(365, Math.floor(body.recurrenceDays)))
        : existing.recurrenceDays;
    const completed =
      typeof body.completed === "boolean" ? body.completed : existing.completed;

    const scheduleChanged =
      nextDueDate !== existing.nextDueDate ||
      notifyDaysBefore !== existing.notifyDaysBefore ||
      recurrence !== existing.recurrence ||
      recurrenceDays !== existing.recurrenceDays;

    const shouldScheduleNext =
      completed &&
      !existing.completed &&
      recurrence !== "none" &&
      recurrenceDays > 0;
    const seriesId = recurrence !== "none"
      ? existing.seriesId ?? randomUUID()
      : existing.seriesId;
    const nextOccurrenceDate = shouldScheduleNext
      ? addRecurrence(existing.nextDueDate, recurrence, recurrenceDays)
      : "";

    const result = await prisma.$transaction(async (tx) => {
      const reminder = await tx.healthReminder.update({
        where: { id: existing.id },
        data: {
          title:
            typeof body.title === "string" ? body.title.trim() : existing.title,
          category:
            typeof body.category === "string" ? body.category : existing.category,
          doneDate:
            typeof body.doneDate === "string"
              ? body.doneDate.trim()
              : existing.doneDate,
          nextDueDate,
          notifyDaysBefore,
          recurrence,
          recurrenceDays,
          seriesId,
          completed,
          notified: scheduleChanged || completed ? false : existing.notified,
          notes:
            typeof body.notes === "string" ? body.notes.trim() : existing.notes,
        },
        include: petSelect,
      });

      if (!shouldScheduleNext) return { reminder };

      const nextReminder = await tx.healthReminder.create({
        data: {
          petId: existing.petId,
          title: reminder.title,
          category: reminder.category,
          doneDate: existing.nextDueDate,
          nextDueDate: nextOccurrenceDate,
          notifyDaysBefore,
          recurrence,
          recurrenceDays,
          seriesId,
          notes: reminder.notes,
        },
        include: petSelect,
      });

      return { reminder, nextReminder };
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Update reminder error:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar lembrete." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.healthReminder.findFirst({
    where: {
      id,
      pet: { userId: user.id },
    },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Lembrete não encontrado." },
      { status: 404 }
    );
  }

  await prisma.healthReminder.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
