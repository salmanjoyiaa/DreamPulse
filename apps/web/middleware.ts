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
  "/onboarding",
];

function isProtected(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((p) => pathname.startsWith(p));
}

function hasSupabaseAuthCookie(request: NextRequest): boolean {
  return request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));
}

async function withTimeout<T>(promise: PromiseLike<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(promise),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function middleware(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const { pathname } = request.nextUrl;

  if (!url || !anonKey) {
    return NextResponse.next({ request });
  }

  // Auth callback and APIs handle their own auth; skip middleware DB work.
  if (pathname.startsWith("/auth/") || pathname.startsWith("/api/")) {
    return NextResponse.next({ request });
  }

  const needsAuth = isProtected(pathname);
  const hasSessionCookie = hasSupabaseAuthCookie(request);

  // Public pages with no session: never call Supabase (avoids MIDDLEWARE_INVOCATION_TIMEOUT).
  if (!needsAuth && !hasSessionCookie) {
    return NextResponse.next({ request });
  }

  // Protected route without a session cookie: redirect immediately.
  if (needsAuth && !hasSessionCookie) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }

  // /login with a cookie: let the client page decide role redirect via /api/me.
  // Avoids multi-query middleware work that can exceed the edge timeout.
  if (pathname === "/login" && hasSessionCookie) {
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

  const userResult = await withTimeout(supabase.auth.getUser(), 4000);
  const user = userResult?.data?.user ?? null;

  if (needsAuth && !user) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }

  if (user && needsAuth) {
    const profileResult = await withTimeout(
      supabase
        .from("profiles")
        .select("onboarding_complete, invite_expires_at")
        .eq("id", user.id)
        .maybeSingle(),
      3000,
    );
    const profile = profileResult?.data ?? null;

    const inviteExpired =
      profile &&
      profile.onboarding_complete === false &&
      profile.invite_expires_at &&
      new Date(profile.invite_expires_at).getTime() < Date.now();

    if (inviteExpired) {
      await withTimeout(supabase.auth.signOut(), 2000);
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
    const platformResult = await withTimeout(
      supabase.from("platform_admins").select("user_id").eq("user_id", user.id).maybeSingle(),
      3000,
    );
    if (!platformResult?.data) {
      const dest = request.nextUrl.clone();
      dest.pathname = "/admin";
      return NextResponse.redirect(dest);
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
