import { getAdminSession } from "@/lib/admin-auth";
import Panel from "@/components/admin/EmailPanel";
export default async function Page() {
  if (!(await getAdminSession("communication.write"))) return null;
  return <Panel />;
}
