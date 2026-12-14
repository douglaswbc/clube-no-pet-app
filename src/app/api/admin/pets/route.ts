import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { adminPagination } from "@/lib/admin-pagination";
import { petFilters } from "@/lib/admin-filters";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

export async function GET(request: NextRequest) {
  if (!(await getAdminSession("pets.read"))) return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  const params = request.nextUrl.searchParams;
  const parsed = petFilters.safeParse(Object.fromEntries(params));
  if (!parsed.success) return NextResponse.json({ error: "Confira os filtros de pets." }, { status: 400 });
  const { q, species, breed, lost, identity, inconsistent } = parsed.data;
  const where: Prisma.PetWhereInput = {
    ...(q ? { name: { contains: q } } : {}),
    ...(species ? { species } : {}),
    ...(breed ? { breed: { contains: breed } } : {}),
    ...(lost ? { lostMode: lost === "1" } : {}),
    ...(identity === "enabled"
      ? { recoveryToken: { not: null } }
      : identity === "missing"
        ? { recoveryToken: null }
        : {}),
    ...(inconsistent === "1"
      ? { OR: [{ tutors: { none: { isPrimary: true } } }, { lostMode: true, recoveryToken: null }] }
      : {}),
  };
  const data = await prisma.$transaction(async (tx) => {
    const total = await tx.pet.count({ where });
    const pagination = adminPagination(total, params.get("page"));
    const pets = await tx.pet.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (pagination.page - 1) * pagination.pageSize,
      take: pagination.pageSize,
      select: {
        id: true,
        name: true,
        species: true,
        breed: true,
        createdAt: true,
        lostMode: true,
        recoveryToken: true,
        user: { select: { nome: true } },
        _count: { select: { sightings: true, tutors: { where: { isPrimary: true } } } },
      },
    });
    return {
      ...pagination,
      pets: pets.map(({ recoveryToken, user, _count, ...pet }) => ({
        ...pet,
        identified: Boolean(recoveryToken),
        ownerName: user.nome,
        sightingsCount: _count.sightings,
        issues: [
          ...(!_count.tutors ? ["Sem responsável principal"] : []),
          ...(pet.lostMode && !recoveryToken ? ["Modo perdido sem identificação ativa"] : []),
        ],
      })),
    };
  });
  return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
