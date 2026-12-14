import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Relatório agregado por parceiro para o painel administrativo.
 * Retorna apenas contagens: nenhum nome, e-mail, telefone ou localização de tutor.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminSession("partners.read");
  if (!admin) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });

  const { id } = await params;
  const partner = await prisma.partner.findUnique({
    where: { id },
    select: { id: true, name: true, status: true, referralCode: true, createdAt: true },
  });
  if (!partner) return NextResponse.json({ error: "Parceiro não encontrado." }, { status: 404 });

  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [leadsTotal, leadsLast30, leadsBySource, leadsByCampaign, redemptionsTotal, redemptionsLast30, campaigns, benefits, benefitsActive, tagBatches, tagStatus] =
    await Promise.all([
      prisma.acquisitionLead.count({ where: { partnerId: id } }),
      prisma.acquisitionLead.count({ where: { partnerId: id, signupAt: { gte: since } } }),
      prisma.acquisitionLead.groupBy({ by: ["source"], where: { partnerId: id }, _count: { _all: true } }),
      prisma.acquisitionLead.groupBy({ by: ["campaignId"], where: { partnerId: id }, _count: { _all: true } }),
      prisma.benefitRedemption.count({ where: { partnerId: id } }),
      prisma.benefitRedemption.count({ where: { partnerId: id, redeemedAt: { gte: since } } }),
      prisma.campaign.findMany({
        where: { partnerId: id },
        select: { id: true, name: true, slug: true, status: true, kind: true, createdAt: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.benefit.count({ where: { partnerId: id } }),
      prisma.benefit.count({ where: { partnerId: id, status: "active" } }),
      prisma.tagBatch.count({ where: { partnerId: id } }),
      prisma.tag.groupBy({ by: ["status"], where: { batch: { partnerId: id } }, _count: { _all: true } }),
    ]);

  const campaignNames = new Map(campaigns.map((campaign) => [campaign.id, campaign.name]));
  const tagsTotal = tagStatus.reduce((total, row) => total + row._count._all, 0);

  return NextResponse.json(
    {
      partner,
      leads: {
        total: leadsTotal,
        last30Days: leadsLast30,
        bySource: leadsBySource
          .map((row) => ({ source: row.source || "(direto)", count: row._count._all }))
          .sort((a, b) => b.count - a.count),
        byCampaign: leadsByCampaign
          .map((row) => ({
            campaignId: row.campaignId,
            campaignName: row.campaignId ? campaignNames.get(row.campaignId) || "(campanha removida)" : "(sem campanha)",
            count: row._count._all,
          }))
          .sort((a, b) => b.count - a.count),
      },
      redemptions: {
        total: redemptionsTotal,
        last30Days: redemptionsLast30,
      },
      benefits: {
        total: benefits,
        active: benefitsActive,
      },
      campaigns,
      tags: {
        batches: tagBatches,
        total: tagsTotal,
        byStatus: tagStatus.map((row) => ({ status: row.status, count: row._count._all })),
      },
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
