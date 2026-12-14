import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { adminPagination } from "@/lib/admin-pagination";
import { recordAdminAction } from "@/lib/admin-audit";
import { createBatchSchema } from "@/lib/tag-schemas";
import { createActivationCode, createTagPublicToken, hashActivationCode, tagKindLabels } from "@/lib/tags";

export async function GET(request: NextRequest) {
  if (!(await getAdminSession("tags.read"))) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const params = request.nextUrl.searchParams;
  const q = (params.get("q") || "").trim().slice(0, 120);
  const status = (params.get("status") || "").trim();
  const data = await prisma.$transaction(async (tx) => {
    const where = {
      ...(q ? { OR: [{ id: { contains: q } }, { publicToken: { contains: q } }, { partnerName: { contains: q } }, { batch: { name: { contains: q } } }] } : {}),
      ...(status ? { status } : {}),
    };
    const total = await tx.tag.count({ where });
    const pagination = adminPagination(total, params.get("page"));
    const tags = await tx.tag.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip: (pagination.page - 1) * pagination.pageSize,
      take: pagination.pageSize,
      include: { batch: { select: { name: true, partner: { select: { id: true, name: true } } } }, pet: { select: { id: true, name: true } }, owner: { select: { email: true, nome: true } } },
    });
    return { ...pagination, tags: tags.map((tag) => ({ ...tag, activationCodeHash: undefined })) };
  });
  return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: NextRequest) {
  const admin = await getAdminSession("tags.write");
  if (!admin) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const parsed = createBatchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dados inválidos." }, { status: 400 });
  const { name, kind, quantity, notes, partnerName } = parsed.data;

  const created = await prisma.$transaction(async (tx) => {
    const batch = await tx.tagBatch.create({ data: { name, kind, notes, createdBy: admin.email } });
    const items: Array<{ id: string; publicToken: string; activationCode: string }> = [];
    for (let i = 0; i < quantity; i++) {
      const publicToken = createTagPublicToken();
      const activationCode = createActivationCode();
      const tag = await tx.tag.create({
        data: {
          publicToken,
          activationCodeHash: hashActivationCode(activationCode),
          kind,
          status: "generated",
          batchId: batch.id,
          partnerName,
          events: { create: { type: "generated", actorType: "admin", actorId: admin.email, summary: "Tag gerada no lote " + name + "." } },
        },
        select: { id: true, publicToken: true },
      });
      items.push({ id: tag.id, publicToken: tag.publicToken, activationCode });
    }
    await tx.adminAuditLog.create({
      data: { adminEmail: admin.email, action: "tags_batch_created", targetType: "tag_batch", targetId: batch.id, summary: "Criou lote " + name + " (" + quantity + " tag(s), " + tagKindLabels[kind] + ")." },
    });
    return { batch, items };
  });

  return NextResponse.json(created, { status: 201, headers: { "Cache-Control": "private, no-store" } });
}
