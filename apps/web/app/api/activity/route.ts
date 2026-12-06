import { NextRequest, NextResponse } from "next/server";
import { requireAuthedMembership } from "../../_lib/admin-session";

type BucketIn = {
  kind?: "app" | "site";
  label?: string;
  bundleOrHost?: string | null;
  seconds?: number;
};

/** Desktop posts incremental foreground app/site seconds while clocked in. */
export async function POST(request: NextRequest) {
  const auth = await requireAuthedMembership();
  if ("error" in auth) return auth.error;

  const { data: policy } = await auth.service
    .from("policy_versions")
    .select("track_applications, track_websites, approved")
    .eq("organization_id", auth.organizationId)
    .eq("approved", true)
    .order("effective_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const body = (await request.json().catch(() => ({}))) as {
    buckets?: BucketIn[];
    deviceId?: string | null;
  };
  const buckets = Array.isArray(body.buckets) ? body.buckets : [];
  if (!buckets.length) {
    return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
  }

  const day = new Date().toISOString().slice(0, 10);
  let upserts = 0;

  for (const raw of buckets) {
    const kind = raw.kind === "site" ? "site" : "app";
    if (kind === "app" && !policy?.track_applications) continue;
    if (kind === "site" && !policy?.track_websites) continue;

    const label = String(raw.label || "").trim().slice(0, 160);
    const seconds = Math.max(0, Math.min(3600, Math.floor(Number(raw.seconds) || 0)));
    if (!label || seconds <= 0) continue;

    const { data: existing } = await auth.service
      .from("activity_buckets")
      .select("id, seconds")
      .eq("organization_id", auth.organizationId)
      .eq("membership_id", auth.membershipId)
      .eq("day", day)
      .eq("kind", kind)
      .eq("label", label)
      .maybeSingle();

    if (existing?.id) {
      await auth.service
        .from("activity_buckets")
        .update({
          seconds: (existing.seconds || 0) + seconds,
          last_seen_at: new Date().toISOString(),
          bundle_or_host: raw.bundleOrHost || null,
          device_id: body.deviceId || null,
        })
        .eq("id", existing.id);
    } else {
      await auth.service.from("activity_buckets").insert({
        organization_id: auth.organizationId,
        membership_id: auth.membershipId,
        device_id: body.deviceId || null,
        kind,
        label,
        bundle_or_host: raw.bundleOrHost || null,
        seconds,
        day,
        last_seen_at: new Date().toISOString(),
      });
    }
    upserts += 1;
  }

  return NextResponse.json({ ok: true, upserts });
}
