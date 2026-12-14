import { getAdminSession } from "@/lib/admin-auth";
import BenefitsPanel from "@/components/admin/BenefitsPanel";
export default async function Page() { if (!(await getAdminSession("benefits.read"))) return null; return <BenefitsPanel />; }
