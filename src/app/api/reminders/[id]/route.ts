import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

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

    const scheduleChanged =
      nextDueDate !== existing.nextDueDate ||
      notifyDaysBefore !== existing.notifyDaysBefore;

    const reminder = await prisma.healthReminder.update({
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
        completed:
          typeof body.completed === "boolean"
            ? body.completed
            : existing.completed,
        notified: scheduleChanged
          ? false
          : typeof body.notified === "boolean"
            ? body.notified
            : existing.notified,
        notes:
          typeof body.notes === "string" ? body.notes.trim() : existing.notes,
      },
      include: {
        pet: {
          select: {
            id: true,
            name: true,
            species: true,
          },
        },
      },
    });

    return NextResponse.json({ reminder });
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
