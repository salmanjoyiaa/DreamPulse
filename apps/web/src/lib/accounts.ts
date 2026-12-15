import "server-only";
import { fail } from "./actions";
import { env } from "./env";
import { adminClient } from "./supabase/admin";

export type SignIn = { userId: string; /** False when an older sign-in was reused: never delete that one on rollback. */ created: boolean };

/**
 * Creates the sign-in for a new person. `password: null` sends an email invite instead.
 * An email that already has a sign-in but no DreamPulse profile (from before this version, or a
 * sign-up that never joined a company) is reused: it gets the new password and is signed out everywhere.
 */
export async function createSignIn(v: { email: string; name: string; password: string | null }): Promise<SignIn> {
  const admin = adminClient();
  const old = await findSignIn(v.email);
  if (old?.has_profile) fail("Someone with that email already has an account. Ask DreamPulse support to add them to your company.", "email_taken");
  if (old) {
    if (!v.password) fail("This email already has a sign-in, so an invite cannot be sent. Choose a temporary password instead.", "email_exists");
    const res = await admin.auth.admin.updateUserById(old.user_id, { password: v.password!, email_confirm: true, user_metadata: { full_name: v.name } });
    if (res.error) fail(/password/i.test(res.error.message) ? `Password not accepted: ${res.error.message}` : "Could not create the account.", "create_failed");
    await endSessions(old.user_id);
    return { userId: old.user_id, created: false };
  }
  const res = v.password
    ? await admin.auth.admin.createUser({ email: v.email, password: v.password, email_confirm: true, user_metadata: { full_name: v.name } })
    : await admin.auth.admin.inviteUserByEmail(v.email, { redirectTo: `${env().NEXT_PUBLIC_SITE_URL}/auth/confirm?next=/account/password`, data: { full_name: v.name } });
  if (res.error || !res.data.user) {
    const msg = res.error?.message ?? "";
    console.error("[accounts] sign-in not created:", res.error?.code ?? msg);
    fail(
      /password/i.test(msg) ? `Password not accepted: ${msg}`
        : !v.password ? "The invite email could not be sent. Check the address, or use a temporary password instead."
        : "Could not create the account.",
      "create_failed",
    );
  }
  return { userId: res.data.user!.id, created: true };
}

async function findSignIn(email: string): Promise<{ user_id: string; has_profile: boolean } | null> {
  const admin = adminClient();
  const found = await admin.rpc("find_sign_in", { p_email: email });
  if (!found.error) return found.data?.[0] ?? null;
  // PGRST202: the web app was deployed before migration 20261216000200. Look the email up the slow way.
  if (found.error.code !== "PGRST202") fail("Could not check that email. Try again.", "create_failed");
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) fail("Could not check that email. Try again.", "create_failed");
    const hit = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (hit) {
      const p = await admin.from("profiles").select("id").eq("id", hit.id).maybeSingle();
      if (p.error) fail("Could not check that email. Try again.", "create_failed");
      return { user_id: hit.id, has_profile: !!p.data };
    }
    if (data.users.length < 200) break;
  }
  return null;
}

/** Undo for a failed multi-step create. */
export async function discardSignIn(s: SignIn) {
  const admin = adminClient();
  if (s.created) await admin.auth.admin.deleteUser(s.userId);
  else await admin.from("profiles").delete().eq("id", s.userId);
}

/** Signs the person out on every device, web and desktop. */
export async function endSessions(userId: string) {
  const { error } = await adminClient().rpc("end_sessions", { p_user: userId });
  if (error) console.error("[accounts] sessions not ended:", error.message);
}
