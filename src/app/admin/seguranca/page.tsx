import { getAdminSession } from "@/lib/admin-auth";
import SecurityPanel from "@/components/admin/SecurityPanel";
export default async function Page() { if (!(await getAdminSession())) return null; return <SecurityPanel/>; }
