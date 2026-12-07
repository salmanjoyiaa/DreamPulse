import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const dreampulseDb = { schema: "dreampulse" as const };

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/admin",
  "/manager",
  "/platform",
  "/download",
  "/chat",
];

export async function middleware(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const { pathname } = request.nextUrl;

  if (!url || !anonKey) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    db: dreampulseDb,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const needsAuth = PROTECTED_PREFIXES.some((p) => pathname.startsWith(p));
  if (needsAuth && !user) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }

  if (user && needsAuth) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("onboarding_complete, invite_expires_at")
      .eq("id", user.id)
      .maybeSingle();

    const inviteExpired =
      profile &&
      profile.onboarding_complete === false &&
      profile.invite_expires_at &&
      new Date(profile.invite_expires_at).getTime() < Date.now();

    if (inviteExpired) {
      await supabase.auth.signOut();
      const login = request.nextUrl.clone();
      login.pathname = "/login";
      login.searchParams.set("invite", "expired");
      return NextResponse.redirect(login);
    }

    if (profile && profile.onboarding_complete === false && pathname !== "/onboarding") {
      const onboard = request.nextUrl.clone();
      onboard.pathname = "/onboarding";
      return NextResponse.redirect(onboard);
    }
  }

  if (user && pathname.startsWith("/platform")) {
    const { data: platformAdmin } = await supabase
      .from("platform_admins")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!platformAdmin) {
      const dest = request.nextUrl.clone();
      dest.pathname = "/admin";
      return NextResponse.redirect(dest);
    }
  }

  if (user && pathname === "/login") {
    const { data: platformAdmin } = await supabase
      .from("platform_admins")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();
    const { data: membership } = await supabase
      .from("organization_memberships")
      .select("role")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    const role = membership?.role as string | undefined;
    const dest = request.nextUrl.clone();
    if (platformAdmin) dest.pathname = "/platform";
    else if (role === "manager") dest.pathname = "/manager";
    else if (role === "employee" || role === "auditor" || !role) dest.pathname = "/dashboard";
    else dest.pathname = "/admin";
    return NextResponse.redirect(dest);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
