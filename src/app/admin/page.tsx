import type { Metadata } from "next";
import { getAdminSession, isAdminConfigured } from "@/lib/admin-auth";
import AdminPanel from "@/components/admin/AdminPanel";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Administração | Clube Nó Pet",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const admin = await getAdminSession();
  return <AdminPanel adminEmail={admin?.email} configured={isAdminConfigured()} />;
}
