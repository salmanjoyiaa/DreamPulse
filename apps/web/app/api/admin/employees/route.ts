import { NextRequest, NextResponse } from "next/server";
import { resolveMembership } from "../../../_lib/org-context";
import { isAdminCapableRole } from "../../../_lib/role-redirect";
import { OrgRoleSchema, type OrgRole } from "../../../_lib/security";
import { createSupabaseRouteClient } from "../../../_lib/supabase-route";
import {
  getSupabaseServiceRoleClient,
  serviceRoleConfigError,
} from "../../../_lib/supabase-server";

const CreateBodySchema = {
  parse(body: Record<string, unknown>) {
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const full_name = typeof body.full_name === "string" ? body.full_name.trim() : "";
    const roleResult = OrgRoleSchema.safeParse(body.role);
    const department =
      typeof body.department === "string" && body.department.trim()
        ? body.department.trim()
        : null;
    const password =
      typeof body.password === "string" && body.password.length > 0
        ? body.password
        : null;
    if (!email || !full_name || !roleResult.success) {
      return { ok: false as const, error: "invalid_payload" };
    }
    return {
      ok: true as const,
      data: {
        email,
        full_name,
        role: roleResult.data,
        department,
        password,
      },
    };
  },
};

async function requireAdminSession() {
  const routeClient = await createSupabaseRouteClient();
  if (!routeClient) {
    return { error: NextResponse.json({ error: "supabase_unconfigured" }, { status: 503 }) };
  }
  const {
    data: { user },
  } = await routeClient.auth.getUser();
  if (!user) {
    return { error: NextResponse.json({ error: "unauthorized" }, { status: 401 }) };
  }
  const membership = await resolveMembership(routeClient, user.id);
  if (!membership || !isAdminCapableRole(membership.role)) {
    return { error: NextResponse.json({ error: "forbidden" }, { status: 403 }) };
  }
  return {
    user,
    membership,
    organizationId: membership.organization_id as string,
  };
}

type MembershipRow = {
  id: string;
  user_id: string;
  role: string;
  department: string | null;
  title: string | null;
  is_active: boolean;
  created_at: string;
  profiles: { full_name: string; email: string | null } | { full_name: string; email: string | null }[] | null;
  member_live_status:
    | { status: string; last_pulse_at: string | null }
    | { status: string; last_pulse_at: string | null }[]
    | null;
};

function first<T>(v: T | T[] | null | undefined): T | null {
  if (v == null) return null;
  return Array.isArray(v) ? (v[0] ?? null) : v;
}

export async function GET() {
  const auth = await requireAdminSession();
  if ("error" in auth && auth.error) return auth.error;

  const admin = getSupabaseServiceRoleClient();
  if (!admin) {
    return NextResponse.json(serviceRoleConfigError(), { status: 503 });
  }

  const organizationId = auth.organizationId!;

  const { data: rows, error } = await admin
    .from("organization_memberships")
    .select(
      `
      id,
      user_id,
      role,
      department,
      title,
      is_active,
      created_at,
      profiles ( full_name, email ),
      member_live_status ( status, last_pulse_at )
    `,
    )
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const memberships = (rows ?? []) as unknown as MembershipRow[];
  const employees = await Promise.all(
    memberships.map(async (row) => {
      const profile = first(row.profiles);
      let email = profile?.email ?? null;
      let authPending = false;

      const { data: authUser } = await admin.auth.admin.getUserById(row.user_id);
      if (authUser?.user?.email) {
        email = authUser.user.email;
      }
      if (authUser?.user && !authUser.user.email_confirmed_at) {
        authPending = true;
      }

      const live = first(row.member_live_status);
      return {
        membershipId: row.id,
        userId: row.user_id,
        email,
        fullName: profile?.full_name ?? "Unknown",
        role: row.role,
        department: row.department,
        title: row.title,
        isActive: row.is_active,
        invitePending: authPending || !row.is_active,
        liveStatus: live?.status ?? "offline",
        lastPulseAt: live?.last_pulse_at ?? null,
        createdAt: row.created_at,
      };
    }),
  );

  return NextResponse.json({
    organizationId,
    employees,
    count: employees.length,
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminSession();
  if ("error" in auth && auth.error) return auth.error;

  const admin = getSupabaseServiceRoleClient();
  if (!admin) {
    return NextResponse.json(serviceRoleConfigError(), { status: 503 });
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const parsed = CreateBodySchema.parse(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { email, full_name, role, department, password } = parsed.data;
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ??
    request.headers.get("origin") ??
    "http://localhost:3000";
  const redirectTo = `${siteUrl}/auth/callback?next=${encodeURIComponent("/onboarding")}`;
  const inviteExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  let userId: string;
  let inviteSent = false;

  if (password) {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name },
    });
    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message ?? "auth_create_failed" },
        { status: 400 },
      );
    }
    userId = data.user.id;
  } else {
    // Admin-only invite: employee completes photo/name/password on /onboarding within 24h.
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo,
      data: { full_name, invite_expires_at: inviteExpiresAt },
    });
    if (error || !data.user) {
      const link = await admin.auth.admin.generateLink({
        type: "invite",
        email,
        options: { redirectTo, data: { full_name, invite_expires_at: inviteExpiresAt } },
      });
      if (link.error || !link.data.user) {
        return NextResponse.json(
          { error: error?.message ?? link.error?.message ?? "invite_failed" },
          { status: 400 },
        );
      }
      userId = link.data.user.id;
      inviteSent = true;
    } else {
      userId = data.user.id;
      inviteSent = true;
    }
  }

  const organizationId = auth.organizationId!;

  await admin.from("profiles").upsert({
    id: userId,
    email,
    full_name,
    onboarding_complete: false,
    invite_expires_at: password ? null : inviteExpiresAt,
  });

  const { data: membershipRow, error: memError } = await admin
    .from("organization_memberships")
    .insert({
      organization_id: organizationId,
      user_id: userId,
      role,
      department,
      title: null,
      is_active: Boolean(password),
    })
    .select("id")
    .single();

  if (memError) {
    return NextResponse.json({ error: memError.message }, { status: 500 });
  }

  const membershipId = membershipRow?.id;

  return NextResponse.json({
    ok: true,
    userId,
    membershipId,
    inviteSent,
    pending: !password,
    inviteExpiresAt: password ? null : inviteExpiresAt,
  });
}

const PatchBodySchema = {
  parse(body: Record<string, unknown>) {
    const membershipId =
      typeof body.membershipId === "string" ? body.membershipId.trim() : "";
    if (!membershipId) return { ok: false as const, error: "missing_membershipId" };

    const updates: {
      role?: OrgRole;
      department?: string | null;
      title?: string | null;
      is_active?: boolean;
      full_name?: string;
    } = {};

    if (body.role !== undefined) {
      const roleResult = OrgRoleSchema.safeParse(body.role);
      if (!roleResult.success || roleResult.data === "owner" || roleResult.data === "superadmin") {
        return { ok: false as const, error: "invalid_role" };
      }
      updates.role = roleResult.data;
    }
    if (body.department !== undefined) {
      updates.department =
        typeof body.department === "string" && body.department.trim()
          ? body.department.trim()
          : null;
    }
    if (body.title !== undefined) {
      updates.title =
        typeof body.title === "string" && body.title.trim() ? body.title.trim() : null;
    }
    if (typeof body.is_active === "boolean") {
      updates.is_active = body.is_active;
    }
    if (typeof body.full_name === "string" && body.full_name.trim()) {
      updates.full_name = body.full_name.trim();
    }

    if (
      updates.role === undefined &&
      updates.department === undefined &&
      updates.title === undefined &&
      updates.is_active === undefined &&
      updates.full_name === undefined
    ) {
      return { ok: false as const, error: "no_updates" };
    }

    return { ok: true as const, data: { membershipId, updates } };
  },
};

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminSession();
  if ("error" in auth && auth.error) return auth.error;

  const admin = getSupabaseServiceRoleClient();
  if (!admin) {
    return NextResponse.json(serviceRoleConfigError(), { status: 503 });
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const parsed = PatchBodySchema.parse(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { membershipId, updates } = parsed.data;
  const organizationId = auth.organizationId!;

  const { data: membership, error: fetchError } = await admin
    .from("organization_memberships")
    .select("id, user_id, organization_id, role")
    .eq("id", membershipId)
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (fetchError || !membership) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const memPatch: Record<string, unknown> = {};
  if (updates.role !== undefined) memPatch.role = updates.role;
  if (updates.department !== undefined) memPatch.department = updates.department;
  if (updates.title !== undefined) memPatch.title = updates.title;
  if (updates.is_active !== undefined) memPatch.is_active = updates.is_active;

  if (Object.keys(memPatch).length > 0) {
    const { error: updateError } = await admin
      .from("organization_memberships")
      .update(memPatch)
      .eq("id", membershipId);
    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }
  }

  if (updates.full_name !== undefined) {
    const { error: profileError } = await admin
      .from("profiles")
      .update({ full_name: updates.full_name })
      .eq("id", membership.user_id);
    if (profileError) {
      return NextResponse.json({ error: profileError.message }, { status: 500 });
    }
  }

  if (updates.is_active === true) {
    await admin
      .from("member_live_status")
      .upsert(
        {
          membership_id: membershipId,
          organization_id: organizationId,
          status: "offline",
          updated_at: new Date().toISOString(),
        },
        { onConflict: "membership_id" },
      );
  }

  return NextResponse.json({ ok: true, membershipId });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAdminSession();
  if ("error" in auth && auth.error) return auth.error;

  const admin = getSupabaseServiceRoleClient();
  if (!admin) {
    return NextResponse.json(serviceRoleConfigError(), { status: 503 });
  }

  const membershipId = request.nextUrl.searchParams.get("membershipId");
  const deleteAuth = request.nextUrl.searchParams.get("deleteAuth") === "true";
  if (!membershipId) {
    return NextResponse.json({ error: "missing_membershipId" }, { status: 400 });
  }

  const { data: membership, error: fetchError } = await admin
    .from("organization_memberships")
    .select("id, user_id, organization_id")
    .eq("id", membershipId)
    .eq("organization_id", auth.organizationId!)
    .maybeSingle();

  if (fetchError || !membership) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const { error: updateError } = await admin
    .from("organization_memberships")
    .update({ is_active: false })
    .eq("id", membershipId);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  await admin
    .from("member_live_status")
    .update({ status: "offline", updated_at: new Date().toISOString() })
    .eq("membership_id", membershipId);

  let authDeleted = false;
  if (deleteAuth) {
    const { error: delError } = await admin.auth.admin.deleteUser(membership.user_id);
    authDeleted = !delError;
  }

  return NextResponse.json({
    ok: true,
    membershipId,
    deactivated: true,
    authDeleted,
  });
}