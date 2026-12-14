import type { Metadata } from "next";
import { getAdminIdentity, isAdminConfigured } from "@/lib/admin-auth";
import SecurityPanel from "@/components/admin/SecurityPanel";
import AdminLogin from "@/components/admin/AdminLogin";
import AdminShell from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Administração | Clube Nó Pet", robots: { index: false, follow: false } };
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await getAdminIdentity();
  if (!admin) return <AdminLogin configured={isAdminConfigured()} />;
  if (!admin.enrolled) return <main className="mx-auto max-w-2xl p-4"><h1 className="mb-4 font-heading text-2xl font-bold">Configuração de segurança</h1><SecurityPanel/></main>;
  return <AdminShell email={admin.email} role={admin.role}>{children}</AdminShell>;
}
