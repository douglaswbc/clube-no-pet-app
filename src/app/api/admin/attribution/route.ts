import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

interface ChannelMetrics {
  source: string;
  signups: number;
  activations: number;
  subscriptions: number;
  tagSales: number;
  redemptions: number;
}

/**
 * Relatório agregado de atribuição first-touch.
 *
 * - Usa apenas a origem registrada no cadastro (UTM, código de parceiro ou
 *   afiliado). Não faz fingerprinting nem cruza outros rastreadores.
 * - Retorna somente contagens; nenhum e-mail, telefone, nome ou localização.
 * - "Tags vendidas/ativadas" conta tags vinculadas a contas atribuídas. Não há
 *   valor de venda porque o modelo de preço da tag é operado fora deste banco.
 */
export async function GET() {
  if (!(await getAdminSession("affiliates.read"))) {
    return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  }

  const now = new Date();
  const leads = await prisma.acquisitionLead.findMany({
    where: { userId: { not: null } },
    select: { userId: true, source: true, medium: true, code: true, campaignId: true },
  });
  const userIds = [...new Set(leads.map((lead) => lead.userId).filter((id): id is string => Boolean(id)))];
  if (userIds.length === 0) {
    return NextResponse.json(
      { totals: emptyTotals(), bySource: [], byMedium: [], byCampaign: [], generatedAt: now.toISOString() },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const [users, tags, redemptions] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, email: true } }),
    prisma.tag.findMany({
      where: { ownerUserId: { in: userIds } },
      select: { ownerUserId: true, status: true },
    }),
    prisma.benefitRedemption.findMany({
      where: { userId: { in: userIds }, status: "confirmed" },
      select: { userId: true },
    }),
  ]);
  const emails = [...new Set(users.map((user) => user.email.toLowerCase()))];
  const subscriptions = await prisma.billingSubscription.findMany({
    where: { email: { in: emails }, status: "active", paidUntil: { gte: now } },
    select: { email: true },
  });
  const activeEmails = new Set(subscriptions.map((row) => row.email?.toLowerCase()).filter(Boolean));
  const emailByUser = new Map(users.map((user) => [user.id, user.email.toLowerCase()]));
  const leadByUser = new Map(leads.map((lead) => [lead.userId as string, lead]));

  const sources = new Map<string, ChannelMetrics>();
  const medias = new Map<string, ChannelMetrics>();
  const campaigns = new Map<string, ChannelMetrics>();

  const bucket = (map: Map<string, ChannelMetrics>, key: string) => {
    const current = map.get(key) ?? {
      source: key,
      signups: 0,
      activations: 0,
      subscriptions: 0,
      tagSales: 0,
      redemptions: 0,
    };
    map.set(key, current);
    return current;
  };

  for (const lead of leads) {
    const source = lead.source || "(direto)";
    const medium = lead.medium || "(não informado)";
    const campaign = lead.campaignId || "(sem campanha)";
    for (const key of [bucket(sources, source), bucket(medias, medium), bucket(campaigns, campaign)]) {
      key.signups += 1;
    }
  }

  for (const tag of tags) {
    if (!tag.ownerUserId || !["sold", "activated", "linked"].includes(tag.status)) continue;
    const lead = leadByUser.get(tag.ownerUserId);
    if (!lead) continue;
    const source = lead.source || "(direto)";
    const medium = lead.medium || "(não informado)";
    const campaign = lead.campaignId || "(sem campanha)";
    for (const key of [bucket(sources, source), bucket(medias, medium), bucket(campaigns, campaign)]) {
      if (tag.status === "sold") key.tagSales += 1;
      if (tag.status === "activated" || tag.status === "linked") key.activations += 1;
    }
  }

  for (const [userId, lead] of leadByUser) {
    const email = emailByUser.get(userId);
    if (!email || !activeEmails.has(email)) continue;
    const source = lead.source || "(direto)";
    const medium = lead.medium || "(não informado)";
    const campaign = lead.campaignId || "(sem campanha)";
    for (const key of [bucket(sources, source), bucket(medias, medium), bucket(campaigns, campaign)]) {
      key.subscriptions += 1;
    }
  }

  for (const redemption of redemptions) {
    const lead = leadByUser.get(redemption.userId);
    if (!lead) continue;
    const source = lead.source || "(direto)";
    const medium = lead.medium || "(não informado)";
    const campaign = lead.campaignId || "(sem campanha)";
    for (const key of [bucket(sources, source), bucket(medias, medium), bucket(campaigns, campaign)]) {
      key.redemptions += 1;
    }
  }

  const totals = emptyTotals();
  for (const row of sources.values()) {
    totals.signups += row.signups;
    totals.activations += row.activations;
    totals.subscriptions += row.subscriptions;
    totals.tagSales += row.tagSales;
    totals.redemptions += row.redemptions;
  }

  const sorted = (map: Map<string, ChannelMetrics>) =>
    [...map.values()].sort((a, b) => b.signups - a.signups || b.activations - a.activations);

  return NextResponse.json(
    {
      totals,
      bySource: sorted(sources),
      byMedium: sorted(medias),
      byCampaign: sorted(campaigns),
      generatedAt: now.toISOString(),
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

function emptyTotals() {
  return { signups: 0, activations: 0, subscriptions: 0, tagSales: 0, redemptions: 0 };
}
