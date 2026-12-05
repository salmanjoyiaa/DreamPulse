import { NextResponse } from "next/server";
import { resolveMembership } from "./org-context";
import { isAdminCapableRole } from "./role-redirect";
import { createSupabaseRouteClient } from "./supabase-route";
import { getSupabaseServiceRoleClient, serviceRoleConfigError } from "./supabase-server";

export async function requireOrgAdminSession() {
  const routeClient = await createSupabaseRouteClient();
  const service = getSupabaseServiceRoleClient();
  if (!routeClient || !service) {
    return { error: NextResponse.json(serviceRoleConfigError(), { status: 503 }) } as const;
  }
  const {
    data: { user },
  } = await routeClient.auth.getUser();
  if (!user) {
    return { error: NextResponse.json({ error: "unauthorized" }, { status: 401 }) } as const;
  }
  const membership = await resolveMembership(routeClient, user.id);
  if (!membership || !isAdminCapableRole(membership.role)) {
    return { error: NextResponse.json({ error: "forbidden" }, { status: 403 }) } as const;
  }
  return {
    user,
    membership,
    organizationId: membership.organization_id as string,
    membershipId: membership.id as string,
    role: membership.role as string,
    service,
    routeClient,
  } as const;
}

export async function requireAuthedMembership() {
  const routeClient = await createSupabaseRouteClient();
  const service = getSupabaseServiceRoleClient();
  if (!routeClient || !service) {
    return { error: NextResponse.json(serviceRoleConfigError(), { status: 503 }) } as const;
  }
  const {
    data: { user },
  } = await routeClient.auth.getUser();
  if (!user) {
    return { error: NextResponse.json({ error: "unauthorized" }, { status: 401 }) } as const;
  }
  const membership = await resolveMembership(routeClient, user.id);
  if (!membership) {
    return { error: NextResponse.json({ error: "forbidden" }, { status: 403 }) } as const;
  }
  return {
    user,
    membership,
    organizationId: membership.organization_id as string,
    membershipId: membership.id as string,
    role: membership.role as string,
    service,
    routeClient,
  } as const;
}
