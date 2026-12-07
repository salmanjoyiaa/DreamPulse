import { NextRequest, NextResponse } from "next/server";
import { requireAuthedMembership } from "../../_lib/admin-session";
import { isAdminCapableRole } from "../../_lib/role-redirect";
import { managerScopedMembershipIds } from "../../_lib/manager-scope";

export async function GET(request: NextRequest) {
  const auth = await requireAuthedMembership();
  if ("error" in auth) return auth.error;

  const mineOnly = request.nextUrl.searchParams.get("mine") === "1";
  const includeSkipped = request.nextUrl.searchParams.get("includeSkipped") === "1";
  const recentLimit = Math.min(
    24,
    Math.max(1, Number(request.nextUrl.searchParams.get("limit") || "48") || 48),
  );
  let query = auth.service
    .from("screenshots")
    .select(
      `
      id,
      membership_id,
      object_path,
      capture_status,
      skip_reason,
      captured_at,
      expires_at,
      bytes,
      width,
      height,
      organization_memberships (
        profiles ( full_name )
      )
    `,
    )
    .eq("organization_id", auth.organizationId)
    .gt("expires_at", new Date().toISOString())
    .order("captured_at", { ascending: false })
    .limit(recentLimit);

  if (includeSkipped && (mineOnly || auth.role === "employee")) {
    query = query.in("capture_status", ["captured", "skipped"]);
  } else {
    query = query.eq("capture_status", "captured");
  }

  if (mineOnly || auth.role === "employee") {
    query = query.eq("membership_id", auth.membershipId);
  } else if (auth.role === "manager") {
    const ids = await managerScopedMembershipIds(
      auth.service,
      auth.organizationId,
      auth.membershipId,
    );
    query = query.in("membership_id", ids);
  } else if (!isAdminCapableRole(auth.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const items = await Promise.all(
    (data || []).map(async (row: any) => {
      let url: string | null = null;
      if (row.object_path) {
        const { data: signed } = await auth.service.storage
          .from("screenshots")
          .createSignedUrl(row.object_path, 60 * 15);
        url = signed?.signedUrl || null;
      }
      const membership = Array.isArray(row.organization_memberships)
        ? row.organization_memberships[0]
        : row.organization_memberships;
      const profile = Array.isArray(membership?.profiles)
        ? membership?.profiles[0]
        : membership?.profiles;
      return {
        id: row.id,
        membershipId: row.membership_id,
        member: profile?.full_name || "Unknown",
        memberName: profile?.full_name || "Unknown",
        capturedAt: row.captured_at,
        expiresAt: row.expires_at,
        captureStatus: row.capture_status,
        skipReason: row.skip_reason,
        width: row.width,
        height: row.height,
        url,
        signedUrl: url,
      };
    }),
  );

  return NextResponse.json({ items });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthedMembership();
  if ("error" in auth) return auth.error;

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "missing_file" }, { status: 400 });
  }

  const capturedAt = new Date();
  const expiresAt = new Date(capturedAt.getTime() + 7 * 24 * 60 * 60 * 1000);
  const ext = file.type.includes("webp") ? "webp" : file.type.includes("jpeg") ? "jpg" : "png";
  const objectPath = `${auth.organizationId}/${auth.membershipId}/${capturedAt.getTime()}.${ext}`;

  const buffer = Buffer.from(await file.arrayBuffer());
  const { error: uploadError } = await auth.service.storage.from("screenshots").upload(objectPath, buffer, {
    contentType: file.type || "image/png",
    upsert: false,
  });
  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 500 });
  }

  const { data, error } = await auth.service
    .from("screenshots")
    .insert({
      organization_id: auth.organizationId,
      membership_id: auth.membershipId,
      object_path: objectPath,
      capture_status: "captured",
      captured_at: capturedAt.toISOString(),
      expires_at: expiresAt.toISOString(),
      bytes: buffer.length,
    })
    .select("id, object_path, captured_at, expires_at")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, screenshot: data });
}
