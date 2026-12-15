import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED = ["/me", "/app", "/platform", "/account", "/no-access", "/welcome"];
type Claims = { sa?: boolean; admin?: string[]; member?: string[] };

function isProtected(pathname: string) {
  return PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

function hasAuthCookie(req: NextRequest) {
  return req.cookies.getAll().some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));
}

function toLogin(req: NextRequest) {
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = `?next=${encodeURIComponent(req.nextUrl.pathname + req.nextUrl.search)}`;
  return NextResponse.redirect(url);
}

/**
 * Keeps the session fresh on signed-in areas and bounces obviously wrong roles early.
 * Public pages never call Supabase (cold calls here caused edge timeouts before).
 * Layouts re-check every rule against the database; this is only the fast path.
 */
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (!isProtected(pathname)) return NextResponse.next();
  if (!hasAuthCookie(req)) return toLogin(req);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.next();

  let res = NextResponse.next({ request: req });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });

  let claims: Record<string, unknown> | null = null;
  try {
    const result = await Promise.race([
      supabase.auth.getClaims(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000)),
    ]);
    if (result === null) return res; // auth slow: let the layout decide
    claims = (result.data?.claims as Record<string, unknown> | undefined) ?? null;
  } catch {
    return res;
  }
  if (!claims) return toLogin(req);

  const dp = ((claims.app_metadata as { dp?: Claims } | undefined)?.dp ?? null) as Claims | null;
  if (dp) {
    const home = dp.sa ? "/platform" : dp.admin?.length ? "/app" : dp.member?.length ? "/me" : "/no-access";
    const deny =
      (pathname.startsWith("/platform") && !dp.sa) ||
      (pathname.startsWith("/app") && !dp.admin?.length) ||
      (pathname.startsWith("/me") && !dp.member?.length);
    if (deny && home !== pathname) {
      const to = req.nextUrl.clone();
      to.pathname = home;
      to.search = "";
      const redirect = NextResponse.redirect(to);
      res.cookies.getAll().forEach((c) => redirect.cookies.set(c));
      return redirect;
    }
  }
  return res;
}

export const config = {
  matcher: ["/me/:path*", "/app/:path*", "/platform/:path*", "/account/:path*", "/no-access", "/welcome"],
};
