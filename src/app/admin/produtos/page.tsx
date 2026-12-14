import { getAdminSession } from "@/lib/admin-auth";
import ProductsPanel from "@/components/admin/ProductsPanel";
export default async function Page() {
  if (!(await getAdminSession("products.read"))) return null;
  return <ProductsPanel />;
}
