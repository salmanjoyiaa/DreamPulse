import { NextRequest, NextResponse } from "next/server";
import { requireAuthedMembership } from "../../_lib/admin-session";

export async function POST(request: NextRequest) {
  const auth = await requireAuthedMembership();
  if ("error" in auth) return auth.error;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const deviceAlias = String(body.deviceAlias || body.hostname || "Desktop").slice(0, 120);
  const osName = String(body.osName || "").slice(0, 64) || null;
  const osVersion = String(body.osVersion || "").slice(0, 64) || null;
  const appVersion = String(body.appVersion || "").slice(0, 32) || null;

  const { data: existing } = await auth.service
    .from("devices")
    .select("id")
    .eq("membership_id", auth.membershipId)
    .eq("device_alias", deviceAlias)
    .maybeSingle();

  if (existing?.id) {
    await auth.service
      .from("devices")
      .update({
        last_seen_at: new Date().toISOString(),
        os_name: osName,
        os_version: osVersion,
        app_version: appVersion,
      })
      .eq("id", existing.id);
    return NextResponse.json({ ok: true, deviceId: existing.id });
  }

  const { data, error } = await auth.service
    .from("devices")
    .insert({
      organization_id: auth.organizationId,
      membership_id: auth.membershipId,
      device_alias: deviceAlias,
      ownership: body.ownership === "personal" ? "personal" : "company",
      os_name: osName,
      os_version: osVersion,
      app_version: appVersion,
      approved: true,
      last_seen_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, deviceId: data.id });
}
