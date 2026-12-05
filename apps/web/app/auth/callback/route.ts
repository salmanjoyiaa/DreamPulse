import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { DREAMPULSE_ORG_ID } from "../../_lib/constants";
import { redirectPathForRole } from "../../_lib/role-redirect";

const dreampulseDb = { schema: "dreampulse" as const };

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  let next = searchParams.get("next");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (code && url && anonKey) {
    const cookieStore = await cookies();
    const supabase = createServerClient(url, anonKey, {
      db: dreampulseDb,
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            /* route handler */
          }
        },
      },
    });
    await supabase.auth.exchangeCodeForSession(code);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const { data: membership } = await supabase
        .from("organization_memberships")
        .select("role, is_active")
        .eq("user_id", user.id)
        .eq("organization_id", DREAMPULSE_ORG_ID)
        .maybeSingle();

      if (membership?.is_active === false) {
        await supabase
          .from("organization_memberships")
          .update({ is_active: true })
          .eq("user_id", user.id)
          .eq("organization_id", DREAMPULSE_ORG_ID);
      }

      next = redirectPathForRole(membership?.role, next);
    }
  }

  const destination = next && next.startsWith("/") ? next : redirectPathForRole(null, null);
  return NextResponse.redirect(`${origin}${destination}`);
}