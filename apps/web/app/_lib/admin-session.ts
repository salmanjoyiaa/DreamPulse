import { createClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { resolveMembership } from "./org-context";
import { isAdminCapableRole } from "./role-redirect";
import { createSupabaseRouteClient } from "./supabase-route";
import { getSupabaseServiceRoleClient, serviceRoleConfigError } from "./supabase-server";

async function resolveUser(routeClient: Awaited<ReturnType<typeof createSupabaseRouteClient>>) {
  if (!routeClient) return null;
  const {
    data: { user: cookieUser },
  } = await routeClient.auth.getUser();
  if (cookieUser) return cookieUser;

  const headerStore = await headers();
  const authHeader = headerStore.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match?.[1]) return null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;

  const bearerClient = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${match[1]}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const {
    data: { user },
  } = await bearerClient.auth.getUser(match[1]);
  return user;
}

async function membershipForUser(
  routeClient: NonNullable<Awaited<ReturnType<typeof createSupabaseRouteClient>>>,
  service: NonNullable<ReturnType<typeof getSupabaseServiceRoleClient>>,
  userId: string,
) {
  const viaRoute = await resolveMembership(routeClient, userId);
  if (viaRoute) return viaRoute;
  // Bearer desktop sessions may lack cookie JWT — fall back to service lookup.
  return resolveMembership(service as typeof routeClient, userId);
}

export async function requireOrgAdminSession() {
  const routeClient = await createSupabaseRouteClient();
  const service = getSupabaseServiceRoleClient();
  if (!routeClient || !service) {
    return { error: NextResponse.json(serviceRoleConfigError(), { status: 503 }) } as const;
  }
  const user = await resolveUser(routeClient);
  if (!user) {
    return { error: NextResponse.json({ error: "unauthorized" }, { status: 401 }) } as const;
  }
  const membership = await membershipForUser(routeClient, service, user.id);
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
  const user = await resolveUser(routeClient);
  if (!user) {
    return { error: NextResponse.json({ error: "unauthorized" }, { status: 401 }) } as const;
  }
  const membership = await membershipForUser(routeClient, service, user.id);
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
