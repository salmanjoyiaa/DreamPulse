"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { PulseLogo } from "../_components/pulse-logo";
import { redirectPathForRole } from "../_lib/role-redirect";
import { createSupabaseBrowserClient } from "../_lib/supabase-browser";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");
  const inviteExpired = searchParams.get("invite") === "expired";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(
    inviteExpired
      ? "Your invite link has expired. Ask your admin to send a new invite."
      : null,
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const meRes = await fetch("/api/me");
        if (!meRes.ok || cancelled) return;
        const me = (await meRes.json()) as {
          role?: string | null;
          isPlatformAdmin?: boolean;
          onboardingComplete?: boolean;
          inviteExpired?: boolean;
        };
        if (me.inviteExpired) return;
        const destination = !me.onboardingComplete
          ? "/onboarding"
          : redirectPathForRole(me.role, nextPath, {
              isPlatformAdmin: me.isPlatformAdmin,
            });
        router.replace(destination);
      } catch {
        // Stay on login if session probe fails.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [nextPath, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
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
          inviteExpired?: boolean;
        };
        if (me.inviteExpired) {
          await supabase.auth.signOut();
          setError("Your invite link has expired. Ask your admin to send a new invite.");
          return;
        }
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
    } catch {
      setError(
        "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to apps/web/.env.local.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(900px 520px at 20% 10%, rgba(255,105,52,.28), transparent 55%), radial-gradient(700px 420px at 80% 80%, rgba(255,173,82,.12), transparent 50%), linear-gradient(165deg, #120e0c 0%, #090909 45%, #0c0a09 100%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.22]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
            maskImage: "radial-gradient(ellipse at 40% 30%, black 10%, transparent 70%)",
          }}
        />
        <div className="relative z-10 flex items-center gap-3">
          <PulseLogo size={36} />
          <div>
            <p className="display text-lg tracking-tight">DreamPulse</p>
            <p className="text-xs uppercase tracking-[0.22em] text-[color:var(--muted)]">Workforce attendance</p>
          </div>
        </div>
        <div className="relative z-10 max-w-md">
          <p className="display text-4xl leading-[1.08] tracking-tight xl:text-5xl">
            Clock in with confidence.
          </p>
          <p className="mt-5 text-base leading-relaxed text-[color:var(--muted)]">
            Secure email and password access for your organization. New teammates join through an admin invite — never a
            public magic link.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-[color:var(--muted)]">
            <li className="flex gap-2">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[color:var(--pulse)]" />
              Desktop tracker with idle auto-break
            </li>
            <li className="flex gap-2">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[color:var(--pulse)]" />
              Project time, leave, and policy-aware capture
            </li>
            <li className="flex gap-2">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[color:var(--pulse)]" />
              Invite links expire in 24 hours
            </li>
          </ul>
        </div>
        <p className="relative z-10 text-xs text-[color:var(--muted)]">© Dream Stays · DreamPulse</p>
      </section>

      <section className="relative flex flex-col justify-center px-6 py-12 sm:px-10 lg:px-16">
        <div
          className="pointer-events-none absolute inset-0 lg:hidden"
          style={{
            background:
              "radial-gradient(600px 320px at 50% 0%, rgba(255,105,52,.18), transparent 60%), #090909",
          }}
        />
        <div className="relative z-10 mx-auto w-full max-w-[420px]">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <PulseLogo size={32} />
            <span className="display text-lg">DreamPulse</span>
          </div>

          <h1 className="display text-3xl tracking-tight sm:text-4xl">Welcome back</h1>
          <p className="mt-2 text-sm text-[color:var(--muted)]">
            Sign in with the work email and password your organization provided.
          </p>

          <form
            onSubmit={onSubmit}
            className="mt-8 space-y-5 rounded-2xl border border-[color:var(--line)] bg-[color:var(--panel)]/80 p-6 shadow-[0_24px_80px_rgba(0,0,0,.35)] backdrop-blur-sm sm:p-8"
          >
            <label className="block text-sm">
              <span className="mb-1.5 block text-[color:var(--muted)]">Work email</span>
              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="dp-input h-12 rounded-xl"
              />
            </label>

            <label className="block text-sm">
              <span className="mb-1.5 block text-[color:var(--muted)]">Password</span>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="dp-input h-12 rounded-xl pr-20"
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-xs text-[color:var(--muted)] hover:text-white"
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </label>

            {error ? (
              <p className="rounded-lg border border-[color:var(--red)]/30 bg-[color:var(--red)]/10 px-3 py-2 text-sm text-[color:var(--red)]" role="alert">
                {error}
              </p>
            ) : null}

            <button type="submit" disabled={busy} className="btn-primary h-12 w-full text-sm disabled:opacity-50">
              {busy ? "Signing in…" : "Sign in"}
            </button>

            <p className="text-center text-xs leading-relaxed text-[color:var(--muted)]">
              New here? Your admin invites you by email. That link expires in 24 hours and opens profile setup (photo,
              name, password).
            </p>
          </form>

          <p className="mt-8 text-center text-xs text-[color:var(--muted)]">
            <Link href="/" className="transition hover:text-white">
              ← Back to DreamPulse
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="grid min-h-screen place-items-center px-6">
          <div className="h-40 w-full max-w-md animate-pulse rounded-2xl bg-white/5" />
        </main>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
