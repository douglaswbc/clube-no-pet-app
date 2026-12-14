import { getAdminSession } from "@/lib/admin-auth";
import CampaignsPanel from "@/components/admin/CampaignsPanel";

export default async function Page() {
  if (!(await getAdminSession("affiliates.read"))) return null;
  return <CampaignsPanel />;
}
