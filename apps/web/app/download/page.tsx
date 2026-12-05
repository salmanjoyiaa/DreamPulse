import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseRouteClient } from "../_lib/supabase-route";

export const instant = false;

export default async function DownloadPage() {
  const supabase = await createSupabaseRouteClient();
  const {
    data: { user },
  } = (await supabase?.auth.getUser()) ?? { data: { user: null } };

  if (!user) {
    redirect("/login?next=/download");
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <div className="mb-2 flex items-center gap-2">
        <span className="pulse-dot" />
        <h1 className="text-3xl font-semibold tracking-tight">Desktop tracker</h1>
      </div>
      <p className="mt-3 text-sm text-[color:var(--muted)]">
        Employee-only installers. Sign in on the app with the same email — the session is remembered on
        this device for faster clock-in next time.
      </p>

      <div className="mt-8 space-y-3">
        {[
          { platform: "win", label: "Windows", hint: "NSIS Setup · .exe" },
          { platform: "mac", label: "macOS", hint: "DMG · Apple Silicon / Intel via CI" },
          { platform: "linux", label: "Linux", hint: "AppImage / DEB via CI" },
        ].map((row) => (
          <div
            key={row.platform}
            className="flex items-center justify-between gap-4 rounded-sm border border-white/15 bg-[color:var(--panel)] p-5"
          >
            <div>
              <p className="font-medium">{row.label}</p>
              <p className="text-xs text-[color:var(--muted)]">{row.hint}</p>
            </div>
            <a
              href={`/api/desktop/download?platform=${row.platform}`}
              className="btn-primary shrink-0 text-sm"
            >
              Download
            </a>
          </div>
        ))}
      </div>

      <p className="mt-8 text-sm text-[color:var(--muted)]">
        <Link href="/dashboard" className="underline underline-offset-2">
          Back to dashboard
        </Link>
      </p>
    </main>
  );
}
