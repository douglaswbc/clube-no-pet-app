export const adminRoles = ["superadmin", "operations", "finance", "support", "marketing"] as const;
export type AdminRole = typeof adminRoles[number];
export const adminRoleLabels: Record<AdminRole, string> = {
  superadmin: "Superadministrador", operations: "Operações", finance: "Financeiro", support: "Suporte", marketing: "Marketing",
};
export const adminPermissions = [
  "overview.read", "metrics.read", "users.read", "users.write", "users.export", "pets.read", "billing.read", "billing.write", "billing.export",
  "plans.read", "plans.write", "legal.read", "legal.write", "communication.read", "communication.write", "integrations.read", "integrations.write", "monitoring.read", "audit.read", "security.write", "finance.read", "finance.export",
  "tags.read", "tags.write", "products.read", "products.write",
  "partners.read", "partners.write", "benefits.read", "benefits.write", "affiliates.read", "affiliates.write",
] as const;
export type AdminPermission = typeof adminPermissions[number];
const roles: Record<AdminRole, readonly AdminPermission[]> = {
  superadmin: adminPermissions,
  operations: ["overview.read", "users.read", "users.write", "users.export", "pets.read", "billing.read", "plans.read", "communication.read", "communication.write", "integrations.read", "monitoring.read", "tags.read", "tags.write", "products.read", "products.write", "partners.read", "partners.write", "benefits.read", "benefits.write"],
  finance: ["overview.read", "metrics.read", "billing.read", "billing.write", "billing.export", "plans.read", "finance.read", "finance.export", "affiliates.read"],
  support: ["users.read", "pets.read", "tags.read"],
  marketing: ["metrics.read", "plans.read", "products.read", "partners.read", "benefits.read", "benefits.write", "affiliates.read", "affiliates.write"],
};
export function canAdmin(role: string, permission: AdminPermission) {
  return Object.hasOwn(roles,role) && roles[role as AdminRole].includes(permission);
}
