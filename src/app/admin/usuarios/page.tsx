import { getAdminSession } from "@/lib/admin-auth";
import Panel from "@/components/admin/UsersPanel";
export default async function Page() {
  if (!(await getAdminSession("users.read"))) return null;
  return <Panel />;
}
