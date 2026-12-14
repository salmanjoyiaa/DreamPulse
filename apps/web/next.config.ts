import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseOrigin = (() => {
  try {
    return new URL(supabaseUrl).origin;
  } catch {
    return "";
  }
})();
const supabaseWs = supabaseOrigin.replace(/^http/, "ws");

const csp = [
  "default-src 'self'",
  // Next.js inlines bootstrap scripts; nonces would force every page dynamic.
  "script-src 'self' 'unsafe-inline'" + (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""),
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${supabaseOrigin}`,
  "font-src 'self' data:",
  `connect-src 'self' ${supabaseOrigin} ${supabaseWs}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Dev logging of server function arguments would print passwords from the login form.
  logging: { serverFunctions: false },
  transpilePackages: ["@dreampulse/ui", "@dreampulse/core", "@dreampulse/config", "@dreampulse/db", "@dreampulse/scripts"],
  // Native image library used by the seed manager to draw placeholder captures.
  serverExternalPackages: ["sharp"],
  images: {
    remotePatterns: supabaseOrigin ? [{ protocol: new URL(supabaseOrigin).protocol.replace(":", "") as "http" | "https", hostname: new URL(supabaseOrigin).hostname }] : [],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        ],
      },
    ];
  },
  async redirects() {
    // Old route names (D-006). Permanent (308) so bookmarks and the old desktop app keep working.
    return [
      { source: "/admin", destination: "/app", permanent: true },
      { source: "/admin/:path*", destination: "/app/:path*", permanent: true },
      { source: "/manager", destination: "/app", permanent: true },
      { source: "/manager/:path*", destination: "/app/:path*", permanent: true },
      { source: "/dashboard", destination: "/me", permanent: true },
      { source: "/dashboard/:path*", destination: "/me/:path*", permanent: true },
      // Installers are for signed-in members only.
      { source: "/download", destination: "/me/download", permanent: false },
    ];
  },
};

export default nextConfig;
