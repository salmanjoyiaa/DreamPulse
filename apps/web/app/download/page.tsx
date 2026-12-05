import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseRouteClient } from "../_lib/supabase-route";

// Auth cookie check — must not be statically prerendered.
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
        Employee-only installer. After install, sign in with your work email — tracking starts
        automatically and syncs to your org.
      </p>

      <div className="mt-8 flex items-center justify-between gap-4 rounded-sm border border-white/15 bg-[color:var(--panel)] p-5">
        <div>
          <p className="font-medium">Windows</p>
          <p className="text-xs text-[color:var(--muted)]">
            DreamPulse-Setup.exe · NSIS · signed-in employees
          </p>
        </div>
        <a href="/api/desktop/download?platform=win" className="btn-primary shrink-0 text-sm">
          Download installer
        </a>
      </div>

      <ul className="mt-4 space-y-2 text-sm text-[color:var(--muted)]">
        <li>macOS installer — coming soon</li>
        <li>Linux installer — coming soon</li>
      </ul>

      <div className="mt-10 rounded-sm border border-white/10 bg-black/20 p-4 text-sm text-[color:var(--muted)]">
        <h2 className="mb-2 text-sm font-medium text-white">After install</h2>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Open DreamPulse from the Start menu or desktop shortcut.</li>
          <li>Sign in with the same email you use here.</li>
          <li>The tracker starts automatically and syncs pulses to your org.</li>
        </ol>
        <p className="mt-3">
          <Link href="/dashboard" className="underline underline-offset-2">
            Back to dashboard
          </Link>
        </p>
      </div>
    </main>
  );
}
