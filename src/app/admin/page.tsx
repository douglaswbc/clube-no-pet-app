import { getAdminSession } from "@/lib/admin-auth";
import Panel from "@/components/admin/OverviewPanel";
import { redirect } from "next/navigation";
import { canAdmin } from "@/lib/admin-permissions";
export default async function Page() {
  const admin = await getAdminSession();
  if (!admin) return null;
  if (!canAdmin(admin.role,"overview.read")) redirect(admin.role === "marketing"?"/admin/analytics":"/admin/usuarios");
  return <Panel />;
}
