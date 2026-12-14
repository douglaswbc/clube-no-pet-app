import { getAdminSession } from "@/lib/admin-auth";
import Panel from "@/components/admin/DocumentsPanel";
export default async function Page() {
  if (!(await getAdminSession("legal.read"))) return null;
  return <Panel />;
}
