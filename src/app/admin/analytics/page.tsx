import { getAdminSession } from "@/lib/admin-auth";
import AnalyticsPanel from "@/components/admin/AnalyticsPanel";
export default async function Page() { if (!(await getAdminSession("metrics.read"))) return null; return <AnalyticsPanel/>; }
