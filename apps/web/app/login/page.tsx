"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { redirectPathForRole } from "../_lib/role-redirect";
import { createSupabaseBrowserClient } from "../_lib/supabase-browser";

type AuthMode = "password" | "magic_link";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");

  const [mode, setMode] = useState<AuthMode>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const redirectTo = useMemo(() => {
    if (typeof window === "undefined") return undefined;
    const origin = window.location.origin;
    const dest = nextPath ?? "/dashboard";
    return `${origin}/auth/callback?next=${encodeURIComponent(dest)}`;
  }, [nextPath]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);

    try {
      const supabase = createSupabaseBrowserClient();

      if (mode === "password") {
        const identifier = email.trim();
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: identifier,
          password,
        });
        if (signInError) {
          setError(signInError.message);
          return;
        }
        const meRes = await fetch("/api/me");
        let destination = nextPath ?? "/dashboard";
        if (meRes.ok) {
          const me = (await meRes.json()) as {
            role?: string | null;
            isPlatformAdmin?: boolean;
            onboardingComplete?: boolean;
          };
          if (!me.onboardingComplete) {
            destination = "/onboarding";
          } else {
            destination = redirectPathForRole(me.role, nextPath, {
              isPlatformAdmin: me.isPlatformAdmin,
            });
          }
        }
        router.push(destination);
        router.refresh();
        return;
      }

      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: redirectTo,
        },
      });
      if (otpError) {
        setError(otpError.message);
        return;
      }
      setMessage("Check your email for the magic link.");
    } catch {
      setError(
        "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to apps/web/.env.local.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col justify-center px-6 py-16">
      <div className="mb-6 flex items-center gap-2">
        <span className="pulse-dot" />
        <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
      </div>
      <p className="mb-8 text-sm text-[color:var(--muted)]">
        Email and password, or a one-time magic link.
      </p>

      <div className="mb-4 flex gap-2 text-sm">
        <button
          type="button"
          className={`rounded-sm border px-3 py-1.5 ${mode === "password" ? "border-[color:var(--pulse)] text-[color:var(--pulse)]" : "border-white/10 text-[color:var(--muted)]"}`}
          onClick={() => setMode("password")}
        >
          Password
        </button>
        <button
          type="button"
          className={`rounded-sm border px-3 py-1.5 ${mode === "magic_link" ? "border-[color:var(--pulse)] text-[color:var(--pulse)]" : "border-white/10 text-[color:var(--muted)]"}`}
          onClick={() => setMode("magic_link")}
        >
          Magic link
        </button>
      </div>

      <form onSubmit={onSubmit} className="panel space-y-4 p-6">
        <label className="block text-sm">
          <span className="mb-1 block text-[color:var(--muted)]">Email (username)</span>
          <input
            type="text"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-sm border border-white/10 bg-black/30 px-3 py-2 outline-none focus:border-[color:var(--pulse)]"
          />
        </label>

        {mode === "password" ? (
          <label className="block text-sm">
            <span className="mb-1 block text-[color:var(--muted)]">Password</span>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-sm border border-white/10 bg-black/30 px-3 py-2 outline-none focus:border-[color:var(--pulse)]"
            />
          </label>
        ) : (
          <p className="text-xs text-[color:var(--muted)]">
            We will email a secure link. No password required.
          </p>
        )}

        {error ? (
          <p className="text-sm text-[color:var(--red)]" role="alert">
            {error}
          </p>
        ) : null}
        {message ? (
          <p className="text-sm text-[color:var(--green)]" role="status">
            {message}
          </p>
        ) : null}

        <button type="submit" disabled={busy} className="btn-primary w-full text-sm">
          {busy
            ? "Working…"
            : mode === "password"
              ? "Sign in"
              : "Send magic link"}
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-[color:var(--muted)]">
        <Link href="/" className="underline underline-offset-2">
          Back to console
        </Link>
      </p>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-md px-6 py-16">
          <div className="h-40 animate-pulse rounded-sm bg-white/10" />
        </main>
      }
    >
      <LoginForm />
    </Suspense>
  );
}