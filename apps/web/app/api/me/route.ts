import { NextResponse } from "next/server";
import { DREAMPULSE_ORG_ID } from "../../_lib/constants";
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
    .select("id, full_name, email, avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  const { data: membership } = await supabase
    .from("organization_memberships")
    .select("id, role, department, title, is_active, organization_id")
    .eq("user_id", user.id)
    .eq("organization_id", DREAMPULSE_ORG_ID)
    .maybeSingle();

  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      emailConfirmed: Boolean(user.email_confirmed_at),
    },
    profile: profile ?? { id: user.id, full_name: user.email ?? "User", email: user.email },
    membership: membership ?? null,
    role: membership?.role ?? null,
    organizationId: DREAMPULSE_ORG_ID,
  });
}