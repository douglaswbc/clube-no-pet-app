import { getAdminSession } from "@/lib/admin-auth";
import Panel from "@/components/admin/NotificationsPanel";
export default async function Page() {
  if (!(await getAdminSession("communication.write"))) return null;
  return <Panel />;
}
