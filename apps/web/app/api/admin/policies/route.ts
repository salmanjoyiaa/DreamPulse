import { NextRequest, NextResponse } from "next/server";
import { requireOrgAdminSession } from "../../../_lib/admin-session";

export async function GET() {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;

  const { data, error } = await auth.service
    .from("policy_versions")
    .select("*")
    .eq("organization_id", auth.organizationId)
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { data: acks } = await auth.service
    .from("policy_acknowledgments")
    .select("id, membership_id, policy_version_id, acknowledged_at")
    .eq("organization_id", auth.organizationId);

  return NextResponse.json({ policies: data || [], acknowledgments: acks || [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;
  if (auth.role === "manager") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const versionLabel = String(body.versionLabel || "").trim();
  if (!versionLabel) return NextResponse.json({ error: "invalid_payload" }, { status: 400 });

  const { data, error } = await auth.service
    .from("policy_versions")
    .insert({
      organization_id: auth.organizationId,
      version_label: versionLabel,
      screenshots_enabled: Boolean(body.screenshotsEnabled),
      screenshot_interval_seconds: Number(body.screenshotIntervalSeconds || 300),
      retention_hours: Math.min(Number(body.retentionHours || 168), 168),
      idle_warning_seconds: Number(body.idleWarningSeconds || 240),
      idle_auto_break_seconds: Number(body.idleAutoBreakSeconds || 300),
      track_applications: Boolean(body.trackApplications),
      track_websites: Boolean(body.trackWebsites),
      approved: Boolean(body.approved),
      effective_at: new Date().toISOString(),
    })
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, policy: data });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;
  if (auth.role === "manager") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const id = String(body.id || "");
  if (!id) return NextResponse.json({ error: "missing_id" }, { status: 400 });

  const updates: Record<string, unknown> = {};
  if (typeof body.approved === "boolean") updates.approved = body.approved;
  if (typeof body.screenshotsEnabled === "boolean") {
    updates.screenshots_enabled = body.screenshotsEnabled;
  }
  if (typeof body.trackApplications === "boolean") {
    updates.track_applications = body.trackApplications;
  }
  if (typeof body.trackWebsites === "boolean") {
    updates.track_websites = body.trackWebsites;
  }
  if (typeof body.retentionHours === "number") {
    updates.retention_hours = Math.min(body.retentionHours, 168);
  }

  const { error } = await auth.service
    .from("policy_versions")
    .update(updates)
    .eq("id", id)
    .eq("organization_id", auth.organizationId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
