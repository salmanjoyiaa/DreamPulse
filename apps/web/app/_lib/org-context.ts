import type { DreampulseRouteClient } from "./supabase-route";

/** Resolve the caller's primary active organization membership (multi-tenant). */
export async function resolveMembership(supabase: DreampulseRouteClient, userId: string) {
  const { data: membership } = await supabase
    .from("organization_memberships")
    .select("id, role, department, title, is_active, organization_id, created_at")
    .eq("user_id", userId)
    .eq("is_active", true)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!membership) return null;

  const { data: organization } = await supabase
    .from("organizations")
    .select("id, name, slug, plan_tier, status")
    .eq("id", membership.organization_id)
    .maybeSingle();

  return {
    ...membership,
    organizations: organization,
  };
}

export async function isPlatformAdmin(supabase: DreampulseRouteClient, userId: string) {
  const { data } = await supabase
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  return Boolean(data?.user_id);
}

export const ADMIN_ROLES = new Set([
  "superadmin",
  "owner",
  "admin",
  "manager",
  "hr",
]);
