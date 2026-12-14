import { getAdminSession } from "@/lib/admin-auth";
import PartnersPanel from "@/components/admin/PartnersPanel";
export default async function Page() { if (!(await getAdminSession("partners.read"))) return null; return <PartnersPanel />; }
