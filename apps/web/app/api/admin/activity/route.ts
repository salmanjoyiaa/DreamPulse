import { NextRequest, NextResponse } from "next/server";
import { requireOrgAdminSession } from "../../../_lib/admin-session";
import { managerScopedMembershipIds } from "../../../_lib/manager-scope";

export async function GET(request: NextRequest) {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;

  const day =
    request.nextUrl.searchParams.get("day") || new Date().toISOString().slice(0, 10);
  const kind = request.nextUrl.searchParams.get("kind"); // app | site | null

  let membershipIds: string[] | null = null;
  if (auth.role === "manager") {
    membershipIds = await managerScopedMembershipIds(
      auth.service,
      auth.organizationId,
      auth.membershipId,
    );
  }

  let query = auth.service
    .from("activity_buckets")
    .select("id, membership_id, kind, label, bundle_or_host, seconds, day, last_seen_at")
    .eq("organization_id", auth.organizationId)
    .eq("day", day)
    .order("seconds", { ascending: false })
    .limit(200);
  if (kind === "app" || kind === "site") query = query.eq("kind", kind);
  if (membershipIds) query = query.in("membership_id", membershipIds);

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const byLabel = new Map<string, { kind: string; label: string; seconds: number }>();
  for (const row of data || []) {
    const key = `${row.kind}:${row.label}`;
    const cur = byLabel.get(key) || { kind: row.kind, label: row.label, seconds: 0 };
    cur.seconds += row.seconds || 0;
    byLabel.set(key, cur);
  }

  const top = [...byLabel.values()].sort((a, b) => b.seconds - a.seconds);
  const apps = top.filter((t) => t.kind === "app").slice(0, 12);
  const sites = top.filter((t) => t.kind === "site").slice(0, 12);

  return NextResponse.json({
    day,
    apps,
    sites,
    rows: data || [],
  });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireOrgAdminSession();
  if ("error" in auth) return auth.error;

  const id = request.nextUrl.searchParams.get("id");
  const membershipId = request.nextUrl.searchParams.get("membershipId");
  const day = request.nextUrl.searchParams.get("day");
  const kind = request.nextUrl.searchParams.get("kind");
  const label = request.nextUrl.searchParams.get("label");

  let query = auth.service
    .from("activity_buckets")
    .delete()
    .eq("organization_id", auth.organizationId);

  if (id) {
    query = query.eq("id", id);
  } else if (membershipId && day && kind && label) {
    query = query
      .eq("membership_id", membershipId)
      .eq("day", day)
      .eq("kind", kind)
      .eq("label", label);
  } else {
    return NextResponse.json({ error: "missing_target" }, { status: 400 });
  }

  if (auth.role === "manager") {
    const scoped = await managerScopedMembershipIds(
      auth.service,
      auth.organizationId,
      auth.membershipId,
    );
    const targetMembership = id
      ? (
          await auth.service
            .from("activity_buckets")
            .select("membership_id")
            .eq("id", id)
            .eq("organization_id", auth.organizationId)
            .maybeSingle()
        ).data?.membership_id
      : membershipId;
    if (!targetMembership || !scoped.includes(targetMembership)) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
  }

  const { error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
