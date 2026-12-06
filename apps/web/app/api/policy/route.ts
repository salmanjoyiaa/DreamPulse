import { NextRequest, NextResponse } from "next/server";
import { requireAuthedMembership } from "../../_lib/admin-session";

export async function GET() {
  const auth = await requireAuthedMembership();
  if ("error" in auth) return auth.error;

  const { data: policy } = await auth.service
    .from("policy_versions")
    .select("*")
    .eq("organization_id", auth.organizationId)
    .eq("approved", true)
    .order("effective_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let acknowledged = false;
  if (policy?.id) {
    const { data: ack } = await auth.service
      .from("policy_acknowledgments")
      .select("id")
      .eq("membership_id", auth.membershipId)
      .eq("policy_version_id", policy.id)
      .maybeSingle();
    acknowledged = Boolean(ack?.id);
  }

  const { data: devices } = await auth.service
    .from("devices")
    .select("id, device_alias, os_name, app_version, last_seen_at, approved")
    .eq("membership_id", auth.membershipId)
    .order("last_seen_at", { ascending: false });

  const { data: profile } = await auth.service
    .from("profiles")
    .select("onboarding_complete")
    .eq("id", auth.user.id)
    .maybeSingle();

  return NextResponse.json({
    policy: policy || null,
    acknowledged,
    devices: devices || [],
    onboardingComplete: Boolean(profile?.onboarding_complete),
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthedMembership();
  if ("error" in auth) return auth.error;

  const body = (await request.json().catch(() => ({}))) as { policyVersionId?: string };
  const policyVersionId = String(body.policyVersionId || "");
  if (!policyVersionId) {
    return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
  }

  const { error } = await auth.service.from("policy_acknowledgments").upsert({
    organization_id: auth.organizationId,
    membership_id: auth.membershipId,
    policy_version_id: policyVersionId,
    acknowledged_at: new Date().toISOString(),
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
