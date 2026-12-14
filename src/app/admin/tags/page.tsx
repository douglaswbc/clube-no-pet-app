import { getAdminSession } from "@/lib/admin-auth";
import TagsPanel from "@/components/admin/TagsPanel";
export default async function Page() {
  if (!(await getAdminSession("tags.read"))) return null;
  return <TagsPanel />;
}
