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
  const [gender, setGender] = useState<(typeof GENDERS)[number]["value"]>("prefer_not_to_say");
  const [avatarPath, setAvatarPath] = useState<string | null>(null);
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
      if (data.onboardingComplete) {
        router.replace(data.role && ["owner", "admin", "superadmin", "manager"].includes(data.role) ? "/admin" : "/dashboard");
        return;
      }
      setEmail(data.profile?.email || data.user?.email || "");
      setFullName(data.profile?.full_name || "");
      if (data.profile?.gender) setGender(data.profile.gender);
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
    setBusy(true);
    setError(null);
    const res = await fetch("/api/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName, email, password: password || undefined, gender, avatarPath }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error || "Could not complete onboarding");
      return;
    }
    router.replace(data.redirect || "/dashboard");
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-6 py-16">
      <div className="mb-8 flex flex-col items-center gap-3 text-center">
        <PulseLogo size={48} />
        <h1 className="display text-3xl">Complete your profile</h1>
        <p className="text-sm text-[color:var(--muted)]">
          Photo, name, email, password and gender are required before you can use DreamPulse.
        </p>
      </div>
      <form onSubmit={onSubmit} className="space-y-4 rounded-xl border border-[color:var(--line)] bg-[color:var(--panel)] p-6">
        <label className="block text-xs uppercase tracking-wide text-[color:var(--muted)]">
          Profile photo
          <input
            type="file"
            accept="image/*"
            className="mt-2 block w-full text-sm"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onUpload(f);
            }}
            required={!avatarPath}
          />
        </label>
        {avatarPath ? <p className="text-xs text-[color:var(--green)]">Photo uploaded</p> : null}
        <label className="block text-xs uppercase tracking-wide text-[color:var(--muted)]">
          Full name
          <input
            className="mt-2 h-11 w-full rounded-lg border border-[color:var(--line)] bg-black/40 px-3"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
        </label>
        <label className="block text-xs uppercase tracking-wide text-[color:var(--muted)]">
          Email
          <input
            type="email"
            className="mt-2 h-11 w-full rounded-lg border border-[color:var(--line)] bg-black/40 px-3"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label className="block text-xs uppercase tracking-wide text-[color:var(--muted)]">
          Password {password ? "" : "(set or confirm)"}
          <input
            type="password"
            className="mt-2 h-11 w-full rounded-lg border border-[color:var(--line)] bg-black/40 px-3"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            placeholder="At least 8 characters"
          />
        </label>
        <label className="block text-xs uppercase tracking-wide text-[color:var(--muted)]">
          Gender
          <select
            className="mt-2 h-11 w-full rounded-lg border border-[color:var(--line)] bg-black/40 px-3"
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
        {error ? <p className="text-sm text-red-300">{error}</p> : null}
        <button type="submit" disabled={busy} className="btn-primary w-full disabled:opacity-50">
          {busy ? "Saving…" : "Continue"}
        </button>
      </form>
    </main>
  );
}
