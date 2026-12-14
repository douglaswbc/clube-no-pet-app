import { getAdminSession } from "@/lib/admin-auth";
import Panel from "@/components/admin/BillingPanel";
export default async function Page() {
  if (!(await getAdminSession("billing.read"))) return null;
  return <Panel />;
}
