"use client";
import { createContext, useContext } from "react";
import { canAdmin, type AdminRole, type AdminPermission } from "@/lib/admin-permissions";
export const AdminRoleContext = createContext<AdminRole>("support");
export function useAdminAccess() {
  const role = useContext(AdminRoleContext);
  return (permission: AdminPermission) => canAdmin(role,permission);
}
