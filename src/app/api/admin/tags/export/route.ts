import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { getLegalSettings } from "@/lib/legal";
import { prisma } from "@/lib/prisma";
import { toCsv } from "@/lib/csv";
import { recordAdminAction } from "@/lib/admin-audit";
import { resolveSiteUrl } from "@/lib/site";

export async function GET(request: NextRequest) {
  const admin = await getAdminSession("tags.read");
  if (!admin) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const batchId = request.nextUrl.searchParams.get("batchId") || undefined;
  const tags = await prisma.tag.findMany({
    where: batchId ? { batchId } : undefined,
    orderBy: [{ createdAt: "desc" }],
    include: { batch: { select: { name: true } }, pet: { select: { name: true } }, owner: { select: { email: true } } },
    take: 5000,
  });
  await recordAdminAction({ adminEmail: admin.email, action: "tags_exported", targetType: "tag", summary: "Exportou " + tags.length + " tag(s) para produção/controle." });
  const rows = [["id","status","tipo","lote","token_publico","url_publica","pet","responsavel_email","parceiro","criado_em"]];
  const base = resolveSiteUrl(await getLegalSettings());
  for (const t of tags) {
    rows.push([t.id, t.status, t.kind, t.batch?.name || "", t.publicToken, base + "/tag/" + t.publicToken, t.pet?.name || "", t.owner?.email || "", t.partnerName || "", t.createdAt.toISOString()]);
  }
  return new NextResponse("\uFEFF" + toCsv(rows), {
    headers: { "Cache-Control": "private, no-store", "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=tags.csv" },
  });
}
