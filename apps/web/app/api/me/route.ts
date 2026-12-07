import { NextResponse } from "next/server";
import { isPlatformAdmin, resolveMembership } from "../../_lib/org-context";
import { createSupabaseRouteClient } from "../../_lib/supabase-route";

export async function GET() {
  const supabase = await createSupabaseRouteClient();
  if (!supabase) {
    return NextResponse.json({ error: "supabase_unconfigured" }, { status: 503 });
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "id, full_name, email, avatar_url, avatar_path, gender, onboarding_complete, profile_completed_at, invite_expires_at",
    )
    .eq("id", user.id)
    .maybeSingle();

  const inviteExpired =
    Boolean(profile) &&
    profile!.onboarding_complete === false &&
    Boolean(profile!.invite_expires_at) &&
    new Date(profile!.invite_expires_at as string).getTime() < Date.now();

  const membership = await resolveMembership(supabase, user.id);
  const platformAdmin = await isPlatformAdmin(supabase, user.id);

  const org = membership?.organizations as
    | { id: string; name: string; slug: string; plan_tier: string; status: string; employee_limit?: number }
    | null
    | undefined;

  let activeSeatCount = 0;
  let employeeLimit = org?.employee_limit ?? null;
  if (membership?.organization_id) {
    const [{ count }, { data: orgRow }] = await Promise.all([
      supabase
        .from("organization_memberships")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", membership.organization_id)
        .eq("is_active", true),
      supabase
        .from("organizations")
        .select("employee_limit, plan_tier, name, slug, status")
        .eq("id", membership.organization_id)
        .maybeSingle(),
    ]);
    activeSeatCount = count || 0;
    if (orgRow) {
      employeeLimit = orgRow.employee_limit ?? employeeLimit;
    }
  }

  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      emailConfirmed: Boolean(user.email_confirmed_at),
    },
    profile: profile ?? {
      id: user.id,
      full_name: user.email ?? "User",
      email: user.email,
      onboarding_complete: false,
    },
    membership: membership
      ? {
          id: membership.id,
          role: membership.role,
          department: membership.department,
          title: membership.title,
          is_active: membership.is_active,
          organization_id: membership.organization_id,
        }
      : null,
    organization: org
      ? {
          id: org.id,
          name: org.name,
          slug: org.slug,
          planTier: org.plan_tier,
          status: org.status,
          employeeLimit,
          activeSeatCount,
        }
      : null,
    role: membership?.role ?? (platformAdmin ? "platform_admin" : null),
    organizationId: membership?.organization_id ?? null,
    isPlatformAdmin: platformAdmin,
    onboardingComplete: Boolean(profile?.onboarding_complete),
    inviteExpiresAt: profile?.invite_expires_at ?? null,
    inviteExpired,
  });
}
