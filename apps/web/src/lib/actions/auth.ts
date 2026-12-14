"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { act, fail } from "../actions";
import { rateLimit } from "../rate-limit";
import { clientIp, origin } from "../request";
import { safeNext } from "../safe-next";
import { getSession, homeFor } from "../session";
import { adminClient } from "../supabase/admin";
import { createClient } from "../supabase/server";


const loginSchema = z.object({
  identifier: z.string().trim().min(3, "Enter your email or company / username").max(200),
  password: z.string().min(1, "Enter your password").max(200),
  next: z.string().optional(),
});

/** Email, or "company / username" (also "company/username"). */
async function resolveEmail(identifier: string): Promise<string | null> {
  if (identifier.includes("@")) return identifier.toLowerCase();
  const m = identifier.match(/^\s*([a-z0-9-]+)\s*\/\s*([a-z0-9._-]+)\s*$/i);
  if (!m) return null;
  const { data } = await adminClient().rpc("resolve_login", { p_company_slug: m[1]!, p_username: m[2]! });
  return (data as string | null) ?? null;
}

export async function login(input: z.input<typeof loginSchema>) {
  const res = await act(loginSchema, input, async ({ identifier, password, next }) => {
    const ip = await clientIp();
    await rateLimit(`login:ip:${ip}`, 20, 600);
    await rateLimit(`login:id:${identifier.toLowerCase()}`, 8, 600);
    const email = await resolveEmail(identifier);
    // Same message whether the account exists or not.
    if (!email) fail("That email, username or password is not right.", "bad_credentials");
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) fail("That email, username or password is not right.", "bad_credentials");
    const session = await getSession();
    if (!session) fail("Your account is not set up yet. Ask your admin.", "no_profile");
    return safeNext(next, homeFor(session));
  });
  if (res.ok) redirect(res.data);
  return res;
}

export async function requestPasswordReset(input: { email: string }) {
  return act(z.object({ email: z.email("Enter a valid email") }), input, async ({ email }) => {
    await rateLimit(`reset:ip:${await clientIp()}`, 5, 900);
    const supabase = await createClient();
    await supabase.auth.resetPasswordForEmail(email.toLowerCase(), { redirectTo: `${await origin()}/auth/callback?next=/reset-password` });
    return null; // Always succeed: never reveal whether the email exists.
  });
}

const passwordSchema = z
  .object({
    password: z
      .string()
      .min(10, "Use at least 10 characters")
      .max(128)
      .refine((p) => /[a-zA-Z]/.test(p) && /[0-9]/.test(p), "Mix letters and numbers"),
    confirm: z.string(),
    next: z.string().optional(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" });

export async function setNewPassword(input: z.input<typeof passwordSchema>) {
  const res = await act(passwordSchema, input, async ({ password, next }) => {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) fail("Your reset link has expired. Request a new one.", "expired");
    const { error } = await supabase.auth.updateUser({ password });
    if (error) fail(error.message.includes("different") ? "Choose a password you have not used here before." : "Could not update the password.", "update_failed");
    await supabase.rpc("clear_password_flag");
    const session = await getSession();
    return safeNext(next, session ? homeFor(session) : "/login");
  });
  if (res.ok) redirect(res.data);
  return res;
}

export async function updateProfile(input: { full_name: string; timezone?: string }) {
  return act(
    z.object({ full_name: z.string().trim().min(1, "Enter your name").max(120), timezone: z.string().max(64).optional() }),
    input,
    async (v) => {
      const supabase = await createClient();
      const { data } = await supabase.auth.getUser();
      if (!data.user) fail("Sign in again.", "auth");
      const { error } = await supabase.from("profiles").update({ full_name: v.full_name, timezone: v.timezone || null }).eq("id", data.user.id);
      if (error) fail("Could not save your profile.", "save_failed");
      return null;
    },
    "Profile saved",
  );
}
