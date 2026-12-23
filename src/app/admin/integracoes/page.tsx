import { getAdminSession } from "@/lib/admin-auth";
import { canAdmin } from "@/lib/admin-permissions";
import Panel from "@/components/admin/IntegrationsPanel";
export default async function Page() {
  const admin = await getAdminSession("integrations.read");
  if (!admin) return null;
  return <Panel canWrite={canAdmin(admin.role, "integrations.write")} />;
}
