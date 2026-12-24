import { getAdminSession } from "@/lib/admin-auth";
import AffiliatesPanel from "@/components/admin/AffiliatesPanel";

export default async function Page() {
  if (!(await getAdminSession("affiliates.read"))) return null;
  return <AffiliatesPanel />;
}
