import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { adminFinance } from "@/lib/admin-finance";
import { toCsv } from "@/lib/csv";
import { recordAdminAction } from "@/lib/admin-audit";

export async function GET(request: NextRequest) {
  const download = request.nextUrl.searchParams.get("format") === "csv";
  const admin = await getAdminSession(download ? "finance.export" : "finance.read");
  if (!admin) return NextResponse.json({ error: "Acesso não autorizado ou autenticação recente necessária." }, { status: 403 });
  const data = await adminFinance();
  const headers = { "Cache-Control": "private, no-store" };
  if (!download) return NextResponse.json(data, { headers });
  const records: Array<Array<string | number | null>> = [["Provedor", "Plano contratado", "MRR conhecido (centavos BRL)", "ARR conhecido (centavos BRL)", "Contratos incluídos", "Condições desconhecidas"]];
  for (const row of data.groups) records.push([row.provider, row.plan, row.monthlyCents, row.annualizedCents, row.included, row.unknown]);
  await recordAdminAction({ adminEmail: admin.email, action: "finance_exported", targetType: "finance", summary: "Exportou recorrência contratada atual. O relatório não representa caixa recebido." });
  return new NextResponse("\uFEFF" + toCsv(records), {
    headers: { ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="recorrencia-contratada.csv"' },
  });
}
