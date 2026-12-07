"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PulseLogo } from "../_components/pulse-logo";
import { createSupabaseBrowserClient } from "../_lib/supabase-browser";

const GENDERS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [gender, setGender] = useState<(typeof GENDERS)[number]["value"]>("prefer_not_to_say");
  const [avatarPath, setAvatarPath] = useState<string | null>(null);
  const [inviteHint, setInviteHint] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/me");
      if (res.status === 401) {
        router.replace("/login?next=/onboarding");
        return;
      }
      const data = await res.json();
      if (data.inviteExpired) {
        const supabase = createSupabaseBrowserClient();
        await supabase.auth.signOut();
        router.replace("/login?invite=expired");
        return;
      }
      if (data.onboardingComplete) {
        router.replace(
          data.role && ["owner", "admin", "superadmin", "manager"].includes(data.role)
            ? "/admin"
            : "/dashboard",
        );
        return;
      }
      setEmail(data.profile?.email || data.user?.email || "");
      setFullName(data.profile?.full_name || "");
      if (data.profile?.gender) setGender(data.profile.gender);
      if (data.inviteExpiresAt) {
        const ms = new Date(data.inviteExpiresAt).getTime() - Date.now();
        const hours = Math.max(0, Math.ceil(ms / (60 * 60 * 1000)));
        setInviteHint(
          hours > 0
            ? `Invite expires in about ${hours} hour${hours === 1 ? "" : "s"}.`
            : "Invite is about to expire — finish setup now.",
        );
      }
    })();
  }, [router]);

  async function onUpload(file: File) {
    const supabase = createSupabaseBrowserClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const path = `avatars/${user.id}/${Date.now()}-${file.name}`;
    const { error: upErr } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
    if (upErr) {
      setError(upErr.message);
      return;
    }
    setAvatarPath(path);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!avatarPath) {
      setError("Profile photo is required.");
      return;
    }

    setBusy(true);
    const res = await fetch("/api/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName, email, password, gender, avatarPath }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      if (data.error === "invite_expired") {
        const supabase = createSupabaseBrowserClient();
        await supabase.auth.signOut();
        router.replace("/login?invite=expired");
        return;
      }
      setError(
        typeof data.message === "string"
          ? data.message
          : typeof data.error === "string"
            ? data.error
            : "Could not complete onboarding",
      );
      return;
    }
    router.replace(data.redirect || "/dashboard");
  }

  return (
    <main className="relative min-h-screen">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(800px 420px at 15% 0%, rgba(255,105,52,.18), transparent 55%), radial-gradient(600px 360px at 90% 100%, rgba(255,173,82,.08), transparent 50%), #090909",
        }}
      />
      <div className="relative z-10 mx-auto flex min-h-screen max-w-lg flex-col justify-center px-6 py-16">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <PulseLogo size={48} />
          <h1 className="display text-3xl tracking-tight sm:text-4xl">Set up your account</h1>
          <p className="max-w-sm text-sm leading-relaxed text-[color:var(--muted)]">
            You were invited by your admin. Add a photo, confirm your details, and create a password before the invite
            expires.
          </p>
          {inviteHint ? (
            <p className="rounded-full border border-[color:var(--pulse)]/30 bg-[color:var(--pulse)]/10 px-3 py-1 text-xs text-[color:var(--pulse)]">
              {inviteHint}
            </p>
          ) : null}
        </div>

        <form
          onSubmit={onSubmit}
          className="space-y-5 rounded-2xl border border-[color:var(--line)] bg-[color:var(--panel)]/80 p-6 shadow-[0_24px_80px_rgba(0,0,0,.35)] backdrop-blur-sm sm:p-8"
        >
          <label className="block text-sm">
            <span className="mb-1.5 block text-[color:var(--muted)]">Profile photo</span>
            <input
              type="file"
              accept="image/*"
              className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-white"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onUpload(f);
              }}
              required={!avatarPath}
            />
            {avatarPath ? <p className="mt-2 text-xs text-[color:var(--green)]">Photo uploaded</p> : null}
          </label>

          <label className="block text-sm">
            <span className="mb-1.5 block text-[color:var(--muted)]">Full name</span>
            <input
              className="dp-input h-12 rounded-xl"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              autoComplete="name"
            />
          </label>

          <label className="block text-sm">
            <span className="mb-1.5 block text-[color:var(--muted)]">Work email</span>
            <input
              type="email"
              className="dp-input h-12 rounded-xl"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </label>

          <label className="block text-sm">
            <span className="mb-1.5 block text-[color:var(--muted)]">Create password</span>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                className="dp-input h-12 rounded-xl pr-20"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                required
                autoComplete="new-password"
                placeholder="At least 8 characters"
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

          <label className="block text-sm">
            <span className="mb-1.5 block text-[color:var(--muted)]">Confirm password</span>
            <input
              type={showPassword ? "text" : "password"}
              className="dp-input h-12 rounded-xl"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={8}
              required
              autoComplete="new-password"
            />
          </label>

          <label className="block text-sm">
            <span className="mb-1.5 block text-[color:var(--muted)]">Gender</span>
            <select
              className="dp-input h-12 rounded-xl"
              value={gender}
              onChange={(e) => setGender(e.target.value as typeof gender)}
              required
            >
              {GENDERS.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </select>
          </label>

          {error ? (
            <p
              className="rounded-lg border border-[color:var(--red)]/30 bg-[color:var(--red)]/10 px-3 py-2 text-sm text-[color:var(--red)]"
              role="alert"
            >
              {error}
            </p>
          ) : null}

          <button type="submit" disabled={busy} className="btn-primary h-12 w-full text-sm disabled:opacity-50">
            {busy ? "Saving…" : "Finish setup"}
          </button>
        </form>
      </div>
    </main>
  );
}
