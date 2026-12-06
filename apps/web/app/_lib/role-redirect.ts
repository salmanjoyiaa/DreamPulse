import type { OrgRole } from "./security";

/** Default post-login destination by org membership role. */
export function redirectPathForRole(
  role: string | null | undefined,
  explicitNext?: string | null,
  opts?: { isPlatformAdmin?: boolean },
): string {
  if (explicitNext && explicitNext !== "/admin") {
    return explicitNext;
  }
  if (opts?.isPlatformAdmin || role === "platform_admin") return "/platform";
  if (!role) return "/dashboard";
  if (role === "employee" || role === "auditor") return "/dashboard";
  if (role === "manager") return "/manager";
  return "/admin";
}

export function isAdminCapableRole(role: string | null | undefined): role is OrgRole {
  return (
    role === "superadmin" ||
    role === "owner" ||
    role === "admin" ||
    role === "manager"
  );
}