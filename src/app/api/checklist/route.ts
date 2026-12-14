import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const items = await prisma.checklistProgress.findMany({
    where: { userId: user.id },
  });

  const progressMap: Record<string, boolean> = {};
  for (const item of items) {
    progressMap[item.itemKey] = item.completed;
  }

  return NextResponse.json({ progress: progressMap }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const itemKey = typeof body.itemKey === "string" ? body.itemKey.trim() : "";
    const completed = Boolean(body.completed);

    if (!itemKey) {
      return NextResponse.json(
        { error: "itemKey é obrigatório." },
        { status: 400 }
      );
    }

    const record = await prisma.checklistProgress.upsert({
      where: {
        userId_itemKey: {
          userId: user.id,
          itemKey,
        },
      },
      update: { completed },
      create: {
        userId: user.id,
        itemKey,
        completed,
      },
    });

    return NextResponse.json({ item: record });
  } catch (error) {
    console.error("Checklist toggle error:", error);
    return NextResponse.json(
      { error: "Erro ao salvar progresso." },
      { status: 500 }
    );
  }
}
