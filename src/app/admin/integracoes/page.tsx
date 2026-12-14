import { getAdminSession } from "@/lib/admin-auth";
import Panel from "@/components/admin/IntegrationsPanel";
export default async function Page() {
  if (!(await getAdminSession("integrations.read"))) return null;
  return <Panel />;
}
