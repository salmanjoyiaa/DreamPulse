"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AUDIT_REASON_MIN_LENGTH } from "@dreampulse/config";
import { seedingAllowed } from "@dreampulse/config/env";
import { deleteSeed, loadSeed, seedStatus } from "@dreampulse/scripts/seed";
import type { Json } from "@dreampulse/db";
import { act, fail, unwrap } from "../actions";
import { env } from "../env";
import { getSession, getSupabase } from "../session";
import { adminClient } from "../supabase/admin";
import { tempPassword } from "../temp-password";

async function assertSuper() {
  const s = await getSession();
  if (!s?.is_super_admin) fail("Only platform super admins can do this.", "forbidden");
  return s!;
}
const done = () => revalidatePath("/platform", "layout");
const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/, "3–40 lowercase letters, digits or dashes");

// ------------------------------------------------------------------ companies
const createSchema = z.object({
  name: z.string().trim().min(2, "Enter the company name").max(120),
  slug,
  timezone: z.string().refine((tz) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }, "Unknown time zone"),
  region: z.enum(["eu-central", "us-east", "ap-southeast"]),
  plan: z.enum(["basic", "pro", "enterprise"]),
  seats: z.coerce.number().int().min(1).max(10000),
  billing: z.enum(["monthly", "annual"]),
  admin_name: z.string().trim().min(2, "Enter the admin's name").max(120),
  admin_email: z.string().trim().toLowerCase().email("Enter a valid email"),
  require_mfa: z.boolean(),
  mode: z.enum(["invite", "password"]),
  request: z.string().uuid().optional(),
  quote: z.string().uuid().optional(),
});

/** Valid username from an email: 3 to 40 characters, starting and ending with a letter or digit. */
function usernameFrom(email: string) {
  return email.split("@")[0]!.replace(/[^a-z0-9._-]/g, "").replace(/^[._-]+/, "").slice(0, 40).replace(/[._-]+$/, "").padEnd(3, "0");
}

/**
 * Provisions a tenant: company, an active starter policy (no screenshots), default leave types and a
 * day shift, then the first admin as owner. Everything is undone if any step fails.
 */
export async function createCompany(input: z.input<typeof createSchema>) {
  return act(createSchema, input, async (v) => {
    const s = await assertSuper();
    const admin = adminClient();
    const free = await slugFree(v.slug);
    if (!free) fail("That company code is taken.", "slug_taken");

    const company = unwrap(
      await admin
        .from("companies")
        .insert({ name: v.name, slug: v.slug, timezone: v.timezone, region: v.region, plan_id: v.plan, seat_limit: v.seats, billing: `${v.billing}_invoice`, require_mfa: v.require_mfa, status: "onboarding" })
        .select("id")
        .single(),
    )!;
    let userId: string | null = null;
    try {
      unwrap(
        await admin.from("capture_policies").insert({
          company_id: company.id, version: 1, status: "active", activated_at: new Date().toISOString(), approved_at: new Date().toISOString(), approved_by: s.user_id,
          screenshots_enabled: false, track_apps: true, track_websites: false, require_acknowledgement: true,
        }),
      );
      unwrap(
        await admin.from("leave_types").insert([
          { company_id: company.id, name: "Annual leave", color: "#FA6436", paid: true, annual_days: 20, notice_days: 14, carry_over_days: 5 },
          { company_id: company.id, name: "Sick leave", color: "#4A90D9", paid: true, annual_days: 10, notice_days: 0, carry_over_days: 0 },
          { company_id: company.id, name: "Unpaid leave", color: "#9B7BEA", paid: false, annual_days: 0, notice_days: 7, carry_over_days: 0 },
        ]),
      );
      unwrap(await admin.from("shifts").insert({ company_id: company.id, name: "Day", starts_at: "09:00", ends_at: "17:30", break_minutes: 30, weekdays: [1, 2, 3, 4, 5] }));

      const existing = await admin.from("profiles").select("id").eq("email", v.admin_email).maybeSingle();
      let password: string | null = null;
      if (existing.data) {
        userId = existing.data.id; // already a DreamPulse user: just add the membership
      } else if (v.mode === "invite") {
        const appUrl = env().NEXT_PUBLIC_SITE_URL;
        const res = await admin.auth.admin.inviteUserByEmail(v.admin_email, { redirectTo: `${appUrl}/auth/confirm?next=/account/password`, data: { full_name: v.admin_name } });
        if (res.error || !res.data.user) fail(`The invite could not be sent: ${res.error?.message ?? "unknown error"}.`, "invite_failed");
        userId = res.data.user!.id;
      } else {
        password = tempPassword();
        const res = await admin.auth.admin.createUser({ email: v.admin_email, password, email_confirm: true, user_metadata: { full_name: v.admin_name } });
        if (res.error || !res.data.user) fail("Could not create the admin account.", "create_failed");
        userId = res.data.user!.id;
      }
      const username = usernameFrom(v.admin_email);
      if (!existing.data) unwrap(await admin.from("profiles").insert({ id: userId!, full_name: v.admin_name, email: v.admin_email, username, must_change_password: v.mode === "password" }));
      unwrap(await admin.from("memberships").insert({ company_id: company.id, user_id: userId!, role: "admin", is_owner: true, username, status: "active", title: "Owner" }));
      unwrap(await admin.from("companies").update({ status: "active" }).eq("id", company.id));
      if (v.quote) unwrap(await admin.from("quote_requests").update({ status: "won", company_id: company.id, handled_by: s.user_id, handled_at: new Date().toISOString() }).eq("id", v.quote));
      if (v.request) unwrap(await admin.from("provisioning_requests").update({ status: "approved", company_id: company.id, handled_by: s.user_id, handled_at: new Date().toISOString() }).eq("id", v.request));
      unwrap(
        await admin.from("audit_log").insert({
          company_id: company.id, actor_user_id: s.user_id, actor_label: s.full_name, action: "company.create", target_type: "company", target_id: company.id, subject_user_id: userId,
          metadata: { plan: v.plan, seats: v.seats, mode: existing.data ? "existing_user" : v.mode },
        }),
      );
      done();
      return { companyId: company.id, password, email: v.admin_email, invited: !existing.data && v.mode === "invite", existingUser: !!existing.data };
    } catch (e) {
      await admin.from("memberships").delete().eq("company_id", company.id);
      await admin.from("capture_policies").delete().eq("company_id", company.id);
      await admin.from("leave_types").delete().eq("company_id", company.id);
      await admin.from("shifts").delete().eq("company_id", company.id);
      await admin.from("companies").delete().eq("id", company.id);
      if (userId && !(await admin.from("memberships").select("user_id").eq("user_id", userId).limit(1)).data?.length) {
        await admin.from("profiles").delete().eq("id", userId);
        await admin.auth.admin.deleteUser(userId);
      }
      throw e;
    }
  }, "Company created");
}

/** Service role: the company_slug_available RPC checks is_super_admin(), which is false without a user JWT. */
async function slugFree(value: string) {
  const { count, error } = await adminClient().from("companies").select("id", { count: "exact", head: true }).eq("slug", value);
  if (error) fail("Could not check the company code.", "check_failed");
  return (count ?? 0) === 0;
}

export async function checkSlug(input: { slug: string }) {
  return act(z.object({ slug }), input, async (v) => {
    await assertSuper();
    // Service role: the RPC's is_super_admin() check sees no user here, so ask the table directly.
    return slugFree(v.slug);
  });
}

export async function setCompanyStatus(input: { company: string; status: "active" | "suspended" | "archived"; reason: string }) {
  return act(
    z.object({ company: z.string().uuid(), status: z.enum(["active", "suspended", "archived"]), reason: z.string().trim().min(AUDIT_REASON_MIN_LENGTH, `At least ${AUDIT_REASON_MIN_LENGTH} characters`).max(300) }),
    input,
    async (v) => {
      await assertSuper();
      const sb = await getSupabase();
      unwrap(await sb.rpc("set_company_status", { p_company: v.company, p_status: v.status, p_reason: v.reason }));
      done();
      return null;
    },
    input.status === "active" ? "Company reactivated" : input.status === "suspended" ? "Company suspended" : "Company archived",
  );
}

export async function setCompanyPlan(input: { company: string; plan: "basic" | "pro" | "enterprise"; seats: number }) {
  return act(z.object({ company: z.string().uuid(), plan: z.enum(["basic", "pro", "enterprise"]), seats: z.coerce.number().int().min(1).max(10000) }), input, async (v) => {
    await assertSuper();
    const sb = await getSupabase();
    unwrap(await sb.rpc("set_company_plan", { p_company: v.company, p_plan: v.plan, p_seats: v.seats }));
    done();
    return null;
  }, "Plan updated");
}

// ------------------------------------------------------------------ reviews and requests
export async function reviewPolicy(input: { id: string; approve: boolean; note?: string }) {
  return act(
    z.object({ id: z.string().uuid(), approve: z.boolean(), note: z.string().trim().max(500).optional() }).refine((v) => v.approve || (v.note?.length ?? 0) >= 8, { message: "Tell the company why (at least 8 characters).", path: ["note"] }),
    input,
    async (v) => {
      await assertSuper();
      const sb = await getSupabase();
      unwrap(await sb.rpc("review_policy", { p_policy: v.id, p_approve: v.approve, p_note: v.note || undefined }));
      done();
      revalidatePath("/app", "layout");
      return null;
    },
    input.approve ? "Policy approved and active" : "Sent back with your note",
  );
}

export async function declineProvisioning(input: { id: string }) {
  return act(z.object({ id: z.string().uuid() }), input, async (v) => {
    const s = await assertSuper();
    unwrap(await adminClient().from("provisioning_requests").update({ status: "declined", handled_by: s.user_id, handled_at: new Date().toISOString() }).eq("id", v.id).eq("status", "pending"));
    done();
    return null;
  }, "Request declined");
}

// ------------------------------------------------------------------ seed data
const SEED_CONFIRM = "DELETE DEMO DATA";

export async function loadDemoData(input: { captures: "none" | "light" | "full" }) {
  return act(z.object({ captures: z.enum(["none", "light", "full"]) }), input, async (v) => {
    const s = await assertSuper();
    const e = env();
    if (!seedingAllowed(e)) fail("Demo data is turned off in production. Set ALLOW_SEED=true to allow it.", "seed_blocked");
    const password = e.SEED_PASSWORD;
    if (!password) fail("Set SEED_PASSWORD in the server environment first. Demo accounts use it to sign in.", "seed_password");
    const db = adminClient();
    const status = await seedStatus(db);
    if (status.some((b) => b.status === "loaded" || b.status === "loading")) fail("Demo data is already loaded. Delete it first.", "seed_loaded");
    const res = await loadSeed(db, { password: password!, captures: v.captures, createdBy: s.user_id, label: `Loaded by ${s.full_name}` });
    done();
    return { batchId: res.batchId, timezone: res.timezone, accounts: res.counts.auth_users ?? null };
  }, "Demo data loaded");
}

export async function deleteDemoData(input: { batch: string; confirm: string }) {
  return act(
    z.object({ batch: z.string().uuid(), confirm: z.string().refine((c) => c.trim() === SEED_CONFIRM, `Type ${SEED_CONFIRM} to confirm`) }),
    input,
    async (v) => {
      const s = await assertSuper();
      const summary = await deleteSeed(adminClient(), v.batch, s.user_id);
      done();
      return summary as Record<string, unknown>;
    },
    "Demo data deleted. Real data was not touched.",
  );
}

// ------------------------------------------------------------------ jobs
export async function runJobNow(input: { id: "capture_retention" | "attendance_rollup" | "stale_devices" | "health" }) {
  return act(z.object({ id: z.enum(["capture_retention", "attendance_rollup", "stale_devices", "health"]) }), input, async (v) => {
    const s = await assertSuper();
    const { runJob } = await import("../jobs");
    const result = await runJob(v.id, `manual:${s.user_id}`);
    unwrap(await adminClient().from("audit_log").insert({ actor_user_id: s.user_id, actor_label: s.full_name, action: "job.run", target_type: "job", target_id: v.id, metadata: JSON.parse(JSON.stringify(result ?? {})) as NonNullable<Json> }));
    done();
    return result as Record<string, unknown>;
  }, "Job finished");
}

// ------------------------------------------------------------------ admins, features, settings

/** A username unique inside the company, derived from the email. */
async function freeUsername(company: string, email: string) {
  const base = email.split("@")[0]!.toLowerCase().replace(/[^a-z0-9._-]/g, "").replace(/^[._-]+|[._-]+$/g, "").slice(0, 34).padEnd(3, "0");
  for (let i = 0; i < 50; i++) {
    const candidate = i ? `${base}${i + 1}` : base;
    const { count } = await adminClient().from("memberships").select("user_id", { count: "exact", head: true }).eq("company_id", company).eq("username", candidate);
    if (!count) return candidate;
  }
  fail("Could not pick a username. Try another email.", "username_taken");
}

/** Finds the account for an email or creates it with a temporary password. */
async function accountFor(email: string, name: string) {
  const admin = adminClient();
  const existing = await admin.from("profiles").select("id, full_name").eq("email", email).maybeSingle();
  if (existing.data) return { userId: existing.data.id, password: null as string | null, created: false };
  const password = tempPassword();
  const res = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name } });
  if (res.error || !res.data.user) fail(res.error?.message?.includes("already") ? "That email has an account without a profile. Contact support." : "Could not create the account.", "create_failed");
  const userId = res.data.user!.id;
  const username = usernameFrom(email);
  const p = await admin.from("profiles").insert({ id: userId, full_name: name, email, username, must_change_password: true });
  if (p.error) {
    await admin.auth.admin.deleteUser(userId);
    fail("Could not create the account.", "create_failed");
  }
  return { userId, password, created: true };
}

const addAdminSchema = z.object({
  company: z.string().uuid(),
  name: z.string().trim().min(2, "Enter a name").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
});

/** Adds a company admin (new account with a temporary password, or an existing person promoted). */
export async function addCompanyAdmin(input: z.input<typeof addAdminSchema>) {
  return act(addAdminSchema, input, async (v) => {
    const s = await assertSuper();
    const admin = adminClient();
    const acc = await accountFor(v.email, v.name);
    const current = await admin.from("memberships").select("role, status").eq("company_id", v.company).eq("user_id", acc.userId).maybeSingle();
    if (current.data) {
      if (current.data.role === "admin" && current.data.status === "active") fail("This person is already an admin of the company.", "already_admin");
      unwrap(await admin.from("memberships").update({ role: "admin", status: "active", deactivated_at: null }).eq("company_id", v.company).eq("user_id", acc.userId));
    } else {
      const username = await freeUsername(v.company, v.email);
      const ins = await admin.from("memberships").insert({ company_id: v.company, user_id: acc.userId, role: "admin", username: username!, status: "active", title: "Admin" });
      if (ins.error) {
        if (acc.created) await admin.auth.admin.deleteUser(acc.userId);
        fail(ins.error.message.includes("seat") ? "The company has no free seats." : "Could not add the admin.", "add_failed");
      }
    }
    await admin.rpc("refresh_role_claims", { p_users: [acc.userId] });
    await admin.from("audit_log").insert({ company_id: v.company, actor_user_id: s.user_id, actor_label: s.full_name, action: "member.admin_add", target_type: "membership", target_id: acc.userId, subject_user_id: acc.userId, metadata: { email: v.email, created: acc.created } });
    done();
    return { email: v.email, password: acc.password };
  }, "Admin added");
}

const FEATURE_KEYS = ["leave", "basic_reports", "shifts", "projects", "screenshots", "activity", "approvals", "advanced_reports", "sso", "audit_export", "api"] as const;
const featuresSchema = z.object({
  company: z.string().uuid(),
  overrides: z.partialRecord(z.enum(FEATURE_KEYS), z.boolean()),
  reason: z.string().trim().max(300).optional(),
});

/** Super admin: switch features on or off for one company, on top of its plan. */
export async function setCompanyFeatures(input: z.input<typeof featuresSchema>) {
  return act(featuresSchema, input, async (v) => {
    await assertSuper();
    const sb = await getSupabase();
    const features = unwrap(await sb.rpc("set_company_features", { p_company: v.company, p_overrides: v.overrides as Json, p_reason: v.reason ?? "" }));
    done();
    revalidatePath("/app", "layout");
    return { features };
  }, "Features saved");
}

const settingsSchema = z.object({
  contact_email: z.union([z.literal(""), z.string().trim().toLowerCase().email("Enter a valid email")]),
  sales_note: z.string().trim().max(300),
  desktop_windows_url: z.union([z.literal(""), z.string().trim().url().startsWith("https://", "Use an https:// link")]),
  desktop_macos_url: z.union([z.literal(""), z.string().trim().url().startsWith("https://", "Use an https:// link")]),
  desktop_linux_url: z.union([z.literal(""), z.string().trim().url().startsWith("https://", "Use an https:// link")]),
});

export async function savePlatformSettings(input: z.input<typeof settingsSchema>) {
  return act(settingsSchema, input, async (v) => {
    await assertSuper();
    const sb = await getSupabase();
    unwrap(await sb.rpc("set_platform_settings", { p_values: v as Json }));
    revalidatePath("/", "layout");
    return null;
  }, "Settings saved");
}

const superSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  name: z.string().trim().max(120).optional(),
});

/** Grants super admin to an existing account, or creates one with a temporary password. */
export async function addPlatformAdmin(input: z.input<typeof superSchema>) {
  return act(superSchema, input, async (v) => {
    await assertSuper();
    const acc = await accountFor(v.email, v.name || v.email.split("@")[0]!);
    const sb = await getSupabase();
    unwrap(await sb.rpc("set_platform_admin", { p_user: acc.userId, p_grant: true }));
    done();
    return { email: v.email, password: acc.password };
  }, "Super admin added");
}

export async function removePlatformAdmin(input: { user: string }) {
  return act(z.object({ user: z.string().uuid() }), input, async (v) => {
    await assertSuper();
    const sb = await getSupabase();
    unwrap(await sb.rpc("set_platform_admin", { p_user: v.user, p_grant: false }));
    done();
    return null;
  }, "Super admin removed");
}

// ------------------------------------------------------------------ quotation requests
const quoteUpdateSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["new", "contacted", "quoted", "won", "lost", "spam"]),
  notes: z.string().trim().max(4000).optional(),
  price: z.coerce.number().min(0).max(10_000_000).optional(),
});

/** Status, private notes and the quoted monthly price. Runs as the signed-in super admin (audited). */
export async function updateQuote(input: z.input<typeof quoteUpdateSchema>) {
  return act(quoteUpdateSchema, input, async (v) => {
    await assertSuper();
    const sb = await getSupabase();
    unwrap(await sb.rpc("update_quote_request", { p_id: v.id, p_status: v.status, p_notes: v.notes || undefined, p_price_cents: v.price !== undefined ? Math.round(v.price * 100) : undefined }));
    revalidatePath("/platform/quotes");
    revalidatePath("/platform", "layout");
    return null;
  }, "Quote updated");
}
