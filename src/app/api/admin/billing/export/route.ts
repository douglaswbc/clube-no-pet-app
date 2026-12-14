import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { csvHeaders, toCsv } from "@/lib/csv";
import { hotmartProvider } from "@/lib/hotmart";
import { prisma } from "@/lib/prisma";

const statusLabels: Record<string, string> = {
  active: "Ativa",
  pending: "Pendente",
  canceled: "Cancelada",
  past_due: "Pausada",
  refunded: "Estornada",
};
const formatDateTime = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

export async function GET() {
  if (!(await getAdminSession("billing.export"))) {
    return NextResponse.json({ error: "Entre como administrador." }, { status: 401 });
  }

  const subscriptions = await prisma.billingSubscription.findMany({
    where: { provider: hotmartProvider },
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    take: 5000,
    select: {
      id: true,
      email: true,
      status: true,
      paidUntil: true,
      providerStatus: true,
      paymentStatus: true,
      paymentPeriodAt: true,
      eventAt: true,
      updatedAt: true,
    },
  });

  const rows = [
    ["ID", "E-mail", "Status", "Paga até", "Status Hotmart", "Status pagamento", "Período", "Último evento", "Atualizado em"],
    ...subscriptions.map((subscription) => [
      subscription.id.replace(/^hotmart:/, ""),
      subscription.email ?? "Sem conta vinculada",
      statusLabels[subscription.status] ?? subscription.status,
      subscription.paidUntil ? formatDateTime.format(subscription.paidUntil) : "",
      subscription.providerStatus,
      subscription.paymentStatus ?? "",
      subscription.paymentPeriodAt ? formatDateTime.format(subscription.paymentPeriodAt) : "",
      formatDateTime.format(subscription.eventAt),
      formatDateTime.format(subscription.updatedAt),
    ]),
  ];

  return new NextResponse(`\uFEFF${toCsv(rows)}`, {
    headers: csvHeaders("assinaturas-clube-no-pet.csv"),
  });
}
