import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { canAdmin } from "@/lib/admin-permissions";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** Contadores do menu lateral, respeitando as permissões de cada área. */
export async function GET() {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });

  const [commissionsPending, subscriptionsPastDue] = await Promise.all([
    canAdmin(admin.role, "affiliates.read")
      ? prisma.partnerCommission.count({ where: { status: "pending" } })
      : Promise.resolve(0),
    canAdmin(admin.role, "billing.read")
      ? prisma.billingSubscription.count({ where: { status: "past_due" } })
      : Promise.resolve(0),
  ]);

  return NextResponse.json(
    { commissionsPending, subscriptionsPastDue },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
