import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { getAdminSession } from "@/lib/admin-auth";
import { getLegalSettings } from "@/lib/legal";
import { prisma } from "@/lib/prisma";
import { resolveSiteUrl } from "@/lib/site";

export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!(await getAdminSession("tags.read"))) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const { id } = await context.params;
  const tag = await prisma.tag.findUnique({ where: { id }, select: { publicToken: true, status: true } });
  if (!tag) return NextResponse.json({ error: "Tag não encontrada." }, { status: 404 });
  const base = resolveSiteUrl(await getLegalSettings());
  const url = base + "/tag/" + tag.publicToken;
  const svg = await QRCode.toString(url, { type: "svg", margin: 1, width: 320, errorCorrectionLevel: "M" });
  return new NextResponse(svg, { headers: { "Cache-Control": "private, no-store", "Content-Type": "image/svg+xml; charset=utf-8" } });
}
