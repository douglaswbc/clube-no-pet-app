import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { PETISCOS_RECIPES } from "@/data/petiscos-recipes";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const rows = await prisma.favoriteRecipe.findMany({
    where: { userId: user.id },
    select: { recipeSlug: true },
  });

  return NextResponse.json({
    favorites: rows.map((r) => r.recipeSlug),
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const recipeSlug =
      typeof body.recipeSlug === "string" ? body.recipeSlug.trim() : "";

    const valid = PETISCOS_RECIPES.some((r) => r.slug === recipeSlug);
    if (!valid) {
      return NextResponse.json(
        { error: "Receita não encontrada." },
        { status: 404 }
      );
    }

    const existing = await prisma.favoriteRecipe.findUnique({
      where: {
        userId_recipeSlug: {
          userId: user.id,
          recipeSlug,
        },
      },
    });

    let favorited = false;
    if (existing) {
      await prisma.favoriteRecipe.delete({ where: { id: existing.id } });
      favorited = false;
    } else {
      await prisma.favoriteRecipe.create({
        data: {
          userId: user.id,
          recipeSlug,
        },
      });
      favorited = true;
    }

    const rows = await prisma.favoriteRecipe.findMany({
      where: { userId: user.id },
      select: { recipeSlug: true },
    });

    return NextResponse.json({
      favorited,
      favorites: rows.map((r) => r.recipeSlug),
    });
  } catch (error) {
    console.error("Favorite toggle error:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar favoritos." },
      { status: 500 }
    );
  }
}
