import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Visão do programa de afiliados para o painel: parceiros, dono da conta,
 * atribuições agregadas e comissões. Nenhum dado pessoal de tutor é
 * devolvido além do nome já visível aos administradores.
 */
export async function GET() {
  if (!(await getAdminSession("affiliates.read"))) {
    return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  }

  const [partners, commissions, commissionTotals, linkedCount, activePartners] = await Promise.all([
    prisma.partner.findMany({
      orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
      select: {
        id: true,
        name: true,
        status: true,
        referralCode: true,
        ownerUserId: true,
        owner: { select: { nome: true } },
        _count: { select: { commissions: true, acquisitionLeads: true, benefits: true, redemptions: true } },
      },
      take: 300,
    }),
    prisma.partnerCommission.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        partnerId: true,
        amountCents: true,
        percent: true,
        status: true,
        notes: true,
        createdAt: true,
        paidAt: true,
        reversedAt: true,
        partner: { select: { name: true } },
        user: { select: { nome: true } },
      },
      take: 500,
    }),
    prisma.partnerCommission.groupBy({
      by: ["status"],
      _sum: { amountCents: true },
      _count: { _all: true },
    }),
    prisma.acquisitionLead.count({ where: { partnerId: { not: null } } }),
    prisma.partner.count({ where: { status: "active" } }),
  ]);

  const pending = commissionTotals.find((row) => row.status === "pending");
  const paid = commissionTotals.find((row) => row.status === "paid");

  return NextResponse.json(
    {
      totals: {
        partners: partners.length,
        activePartners,
        signups: linkedCount,
        pendingCommissions: pending?._count._all ?? 0,
        pendingCents: pending?._sum.amountCents ?? 0,
        paidCents: paid?._sum.amountCents ?? 0,
      },
      partners,
      commissions,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
