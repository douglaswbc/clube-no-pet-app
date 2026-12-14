import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { isRecurrenceUnit } from "@/lib/reminders";
import { featureRequired, getUserEntitlements, hasFeature } from "@/lib/entitlements";

const VALID_CATEGORIES = ["Vacinas", "Vermífugo", "Antipulgas", "Banho & Tosa"];

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const petId = searchParams.get("petId");
  const category = searchParams.get("category");

  const reminders = await prisma.healthReminder.findMany({
    where: {
      pet: {
        userId: user.id,
      },
      ...(petId ? { petId } : {}),
      ...(category && VALID_CATEGORIES.includes(category) ? { category } : {}),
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
    orderBy: [{ completed: "asc" }, { nextDueDate: "asc" }],
  });

  return NextResponse.json({ reminders }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const entitlements = await getUserEntitlements(user);
  if (!hasFeature(entitlements, "pet.reminders")) {
    return NextResponse.json(featureRequired("pet.reminders", entitlements), { status: 403 });
  }

  try {
    const body = await request.json();
    const petId = typeof body.petId === "string" ? body.petId : "";
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const category =
      typeof body.category === "string" && VALID_CATEGORIES.includes(body.category)
        ? body.category
        : "Vacinas";
    const doneDate =
      typeof body.doneDate === "string" ? body.doneDate.trim() : "";
    const nextDueDate =
      typeof body.nextDueDate === "string" ? body.nextDueDate.trim() : "";
    const notifyDaysBefore =
      typeof body.notifyDaysBefore === "number" &&
      body.notifyDaysBefore >= 0 &&
      body.notifyDaysBefore <= 30
        ? Math.floor(body.notifyDaysBefore)
        : 1;
    const notes = typeof body.notes === "string" ? body.notes.trim() : "";
    const recurrence = isRecurrenceUnit(body.recurrence) ? body.recurrence : "none";
    const recurrenceDays =
      typeof body.recurrenceDays === "number" && body.recurrenceDays >= 1
        ? Math.min(365, Math.floor(body.recurrenceDays))
        : 0;

    if (!petId || !title || !nextDueDate) {
      return NextResponse.json(
        { error: "Selecione o pet, informe o título e a próxima data." },
        { status: 400 }
      );
    }

    const pet = await prisma.pet.findFirst({
      where: { id: petId, userId: user.id },
    });

    if (!pet) {
      return NextResponse.json(
        { error: "Pet não encontrado." },
        { status: 404 }
      );
    }

    const reminder = await prisma.healthReminder.create({
      data: {
        petId: pet.id,
        title,
        category,
        doneDate,
        nextDueDate,
        notifyDaysBefore,
        notes,
        recurrence,
        recurrenceDays,
        seriesId: recurrence !== "none" ? randomUUID() : null,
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

    return NextResponse.json({ reminder }, { status: 201 });
  } catch (error) {
    console.error("Create reminder error:", error);
    return NextResponse.json(
      { error: "Erro ao criar lembrete de saúde." },
      { status: 500 }
    );
  }
}
