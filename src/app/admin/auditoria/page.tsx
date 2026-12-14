import { getAdminSession } from "@/lib/admin-auth";
import Panel from "@/components/admin/AuditPanel";
export default async function Page() {
  if (!(await getAdminSession("audit.read"))) return null;
  return <Panel />;
}
