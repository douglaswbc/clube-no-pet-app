import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-auth";
import FinancePanel from "@/components/admin/FinancePanel";
export default async function FinancePage() {
  if (!await getAdminSession("finance.read")) redirect("/admin");
  return <FinancePanel/>;
}
