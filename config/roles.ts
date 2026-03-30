/**
 * Role definitions and permission matrix for tenant membership.
 */

export type RoleId = "owner" | "admin" | "operator" | "viewer";

export const ROLES: Record<RoleId, { label: string; order: number }> = {
  owner: { label: "Sahip", order: 4 },
  admin: { label: "Yönetici", order: 3 },
  operator: { label: "Operatör", order: 2 },
  viewer: { label: "Görüntüleyici", order: 1 },
};

export const PERMISSIONS: Record<RoleId, string[]> = {
  owner: [
    "tenant:manage",
    "members:manage",
    "sites:manage",
    "api_keys:manage",
    "jobs:manage",
    "billing:manage",
    "settings:manage",
  ],
  admin: [
    "tenant:manage",
    "members:manage",
    "sites:manage",
    "api_keys:manage",
    "jobs:manage",
    "billing:view",
    "settings:manage",
  ],
  operator: [
    "sites:view",
    "jobs:manage",
    "billing:view",
  ],
  viewer: [
    "sites:view",
    "jobs:view",
    "billing:view",
  ],
};

export function hasPermission(role: RoleId, permission: string): boolean {
  const perms = PERMISSIONS[role];
  return perms?.includes(permission) ?? false;
}

export function requireRole(
  userRole: RoleId | null,
  allowedRoles: RoleId[]
): boolean {
  if (!userRole) return false;
  return allowedRoles.includes(userRole);
}
