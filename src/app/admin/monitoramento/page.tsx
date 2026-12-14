import { getAdminSession } from "@/lib/admin-auth";
import Panel from "@/components/admin/MonitoringPanel";
export default async function Page() {
  if (!(await getAdminSession("monitoring.read"))) return null;
  return <Panel />;
}
