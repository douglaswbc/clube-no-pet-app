import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { todayInSaoPaulo } from "@/lib/sao-paulo-date";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const today = todayInSaoPaulo();
  const inSevenDays = todayInSaoPaulo(new Date(Date.now() + 7 * 86_400_000));
  const base = { pet: { userId: user.id }, completed: false };

  const [pending, overdue, todayCount, nextSevenDays, lostPets, petsTotal] = await Promise.all([
    prisma.healthReminder.count({ where: base }),
    prisma.healthReminder.count({
      where: { ...base, nextDueDate: { lt: today } },
    }),
    prisma.healthReminder.count({
      where: { ...base, nextDueDate: today },
    }),
    prisma.healthReminder.count({
      where: { ...base, nextDueDate: { gte: today, lte: inSevenDays } },
    }),
    prisma.pet.count({ where: { userId: user.id, lostMode: true } }),
    prisma.pet.count({ where: { userId: user.id } }),
  ]);

  return NextResponse.json({
    reminders: { pending, overdue, today: todayCount, nextSevenDays },
    pets: { total: petsTotal, lost: lostPets },
    checkedDate: today,
  }, { headers: { "Cache-Control": "no-store" } });
}
