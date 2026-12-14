import { getAdminSession } from "@/lib/admin-auth";
import PetsPanel from "@/components/admin/PetsPanel";
export default async function Page() {
  if (!(await getAdminSession("pets.read"))) return null;
  return <PetsPanel />;
}
