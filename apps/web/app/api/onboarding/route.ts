import { NextResponse } from "next/server";
import { z } from "zod";
import { ADMIN_ROLES, resolveMembership } from "../../_lib/org-context";
import { getSupabaseServiceRoleClient } from "../../_lib/supabase-server";
import { createSupabaseRouteClient } from "../../_lib/supabase-route";

const bodySchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(8).max(128).optional(),
  gender: z.enum(["male", "female", "prefer_not_to_say"]),
  avatarPath: z.string().nullable().optional(),
});

export async function POST(request: Request) {
  const supabase = await createSupabaseRouteClient();
  if (!supabase) {
    return NextResponse.json({ error: "supabase_unconfigured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { fullName, email, password, gender, avatarPath } = parsed.data;

  if (password) {
    const { error: pwError } = await supabase.auth.updateUser({ password, email });
    if (pwError) {
      return NextResponse.json({ error: pwError.message }, { status: 400 });
    }
  } else if (email !== user.email) {
    const { error: emailError } = await supabase.auth.updateUser({ email });
    if (emailError) {
      return NextResponse.json({ error: emailError.message }, { status: 400 });
    }
  }

  const admin = getSupabaseServiceRoleClient();
  const client = admin ?? supabase;

  const { error: profileError } = await client.from("profiles").upsert({
    id: user.id,
    full_name: fullName,
    email,
    gender,
    avatar_path: avatarPath ?? null,
    avatar_url: avatarPath ?? null,
    onboarding_complete: true,
    profile_completed_at: new Date().toISOString(),
  });

  if (profileError) {
    return NextResponse.json({ error: profileError.message }, { status: 500 });
  }

  const membership = await resolveMembership(supabase, user.id);
  const role = membership?.role ?? "employee";
  const redirect = ADMIN_ROLES.has(String(role)) ? "/admin" : "/dashboard";

  return NextResponse.json({ ok: true, redirect });
}
