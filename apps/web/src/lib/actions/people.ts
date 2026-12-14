"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Update } from "@dreampulse/db";
import { act, fail, unwrap } from "../actions";
import { env } from "../env";
import { getSession, getSupabase } from "../session";
import { adminClient } from "../supabase/admin";
import { tempPassword } from "../temp-password";

const uuid = z.string().uuid();

/** Confirms the caller is an active admin of the company. Returns the session. */
async function assertAdmin(companyId: string) {
  const session = await getSession();
  const m = session?.memberships.find((x) => x.company_id === companyId && x.role === "admin");
  if (!session || !m) fail("You are not an admin of this company.", "forbidden");
  return { session, membership: m };
}

/** Readable temporary password: 3 words-ish blocks + digits, ~60 bits. */
const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9._-]{1,38}[a-z0-9]$/, "3–40 characters: letters, numbers, dots, dashes");

const createSchema = z.object({
  company: uuid,
  full_name: z.string().trim().min(1, "Enter a name").max(120),
  username,
  email: z.union([z.literal(""), z.email("Enter a valid email")]).optional(),
  role: z.enum(["admin", "employee"]),
  title: z.string().trim().max(80).optional(),
  department: uuid.optional(),
  shift: uuid.optional(),
  teams: z.array(uuid).max(20).default([]),
  projects: z.array(uuid).max(50).default([]),
  /** temporary: we generate a password · password: the admin sets one · invite: email link, they choose it. */
  access: z.enum(["temporary", "password", "invite"]).default("temporary"),
  password: z.string().max(128).optional(),
  must_change: z.boolean().default(true),
}).superRefine((v, ctx) => {
  if (v.access === "invite" && !v.email) ctx.addIssue({ code: "custom", path: ["email"], message: "An invite needs a work email" });
  if (v.access === "password" && (!v.password || v.password.length < 10)) ctx.addIssue({ code: "custom", path: ["password"], message: "At least 10 characters" });
});

export async function createEmployee(input: z.input<typeof createSchema>) {
  return act(createSchema, input, async (v) => {
    const { session, membership } = await assertAdmin(v.company);
    const sb = await getSupabase();
    const available = unwrap(await sb.rpc("username_available", { p_company: v.company, p_username: v.username }));
    if (!available) fail("That username is taken in your company.", "username_taken");

    const admin = adminClient();
    const email = v.email ? v.email.toLowerCase() : `${membership.company_slug}.${v.username}@users.dreampulse.invalid`;
    const password = v.access === "password" ? v.password! : v.access === "temporary" ? tempPassword() : null;
    const created =
      v.access === "invite"
        ? await admin.auth.admin.inviteUserByEmail(email, { redirectTo: `${env().NEXT_PUBLIC_SITE_URL}/auth/confirm?next=/account/password`, data: { full_name: v.full_name } })
        : await admin.auth.admin.createUser({ email, password: password!, email_confirm: true, user_metadata: { full_name: v.full_name } });
    if (created.error || !created.data.user) {
      const msg = created.error?.message ?? "";
      fail(
        msg.includes("already") ? "Someone with that email already has an account. Ask DreamPulse support to add them to your company."
          : /password/i.test(msg) ? `Password not accepted: ${msg}`
          : v.access === "invite" ? "The invite email could not be sent. Check the address, or create the account with a password instead."
          : "Could not create the account.",
        "create_failed",
      );
    }
    const userId = created.data.user.id;
    try {
      unwrap(await admin.from("profiles").insert({ id: userId, full_name: v.full_name, email: v.email || null, username: v.username, must_change_password: v.access === "temporary" || (v.access === "password" && v.must_change) }));
      unwrap(
        await admin.from("memberships").insert({
          company_id: v.company, user_id: userId, role: v.role, title: v.title || null, username: v.username, department_id: v.department ?? null, status: "active",
        }),
      );
      if (v.shift) unwrap(await admin.from("shift_assignments").insert({ company_id: v.company, user_id: userId, shift_id: v.shift, effective_from: new Date().toISOString().slice(0, 10) }));
      if (v.teams.length) unwrap(await admin.from("team_members").insert(v.teams.map((t) => ({ company_id: v.company, team_id: t, user_id: userId }))));
      if (v.projects.length) unwrap(await admin.from("project_assignments").insert(v.projects.map((p) => ({ company_id: v.company, project_id: p, user_id: userId }))));
      unwrap(
        await admin.from("audit_log").insert({
          company_id: v.company, actor_user_id: session.user_id, actor_label: session.full_name, action: "member.create", target_type: "membership", target_id: userId, subject_user_id: userId,
          metadata: { role: v.role, username: v.username, access: v.access },
        }),
      );
    } catch (e) {
      // Roll back the half-created account so the username and email can be reused.
      await admin.from("memberships").delete().eq("user_id", userId).eq("company_id", v.company);
      await admin.auth.admin.deleteUser(userId);
      throw e;
    }
    revalidatePath("/app", "layout");
    return { userId, password: v.access === "temporary" ? password : null, invited: v.access === "invite", signIn: `${membership.company_slug} / ${v.username}`, email: v.email || null };
  });
}

const updateSchema = z.object({
  company: uuid,
  user: uuid,
  role: z.enum(["admin", "employee"]).optional(),
  title: z.string().trim().max(80).nullable().optional(),
  department: uuid.nullable().optional(),
  status: z.enum(["active", "deactivated"]).optional(),
});

export async function updateMember(input: z.input<typeof updateSchema>) {
  return act(updateSchema, input, async (v) => {
    await assertAdmin(v.company);
    const sb = await getSupabase();
    const patch: Update<"memberships"> = {};
    if (v.role) patch.role = v.role;
    if (v.title !== undefined) patch.title = v.title || null;
    if (v.department !== undefined) patch.department_id = v.department;
    if (v.status) {
      patch.status = v.status;
      patch.deactivated_at = v.status === "deactivated" ? new Date().toISOString() : null;
    }
    const res = await sb.from("memberships").update(patch).eq("company_id", v.company).eq("user_id", v.user).select("id");
    unwrap(res);
    if (!res.data?.length) fail("You cannot change this person. Owners and your own role are protected.", "forbidden");
    if (v.status === "deactivated") {
      // End their sessions everywhere and close any open time entry.
      await adminClient().from("time_entries").update({ ended_at: new Date().toISOString() }).eq("user_id", v.user).eq("company_id", v.company).is("ended_at", null);
      await adminClient().auth.admin.signOut(v.user).catch(() => undefined);
    }
    revalidatePath("/app", "layout");
    return null;
  }, "Saved");
}

export async function resetMemberPassword(input: { company: string; user: string }) {
  return act(z.object({ company: uuid, user: uuid }), input, async (v) => {
    const { session } = await assertAdmin(v.company);
    if (v.user === session.user_id) fail("Change your own password from Account and security.", "self");
    const admin = adminClient();
    const { data: m } = await admin.from("memberships").select("is_owner").eq("company_id", v.company).eq("user_id", v.user).maybeSingle();
    if (!m) fail("That person is not in your company.", "not_member");
    if (m.is_owner) fail("The owner resets their own password.", "owner");
    const password = tempPassword();
    const { error } = await admin.auth.admin.updateUserById(v.user, { password });
    if (error) fail("Could not reset the password.", "reset_failed");
    await admin.from("profiles").update({ must_change_password: true }).eq("id", v.user);
    await admin.from("audit_log").insert({ company_id: v.company, actor_user_id: session.user_id, actor_label: session.full_name, action: "member.password_reset", target_type: "membership", target_id: v.user, subject_user_id: v.user });
    return { password };
  });
}

const deleteSchema = z.object({ company: uuid, user: uuid, reason: z.string().trim().min(8, "Give a reason of at least 8 characters").max(500) });

/** Permanent removal: their data in this company, their capture files, and the account if nothing else uses it. */
export async function deleteMember(input: z.input<typeof deleteSchema>) {
  return act(deleteSchema, input, async (v) => {
    await assertAdmin(v.company);
    const sb = await getSupabase();
    const res = unwrap(await sb.rpc("delete_member", { p_company: v.company, p_user: v.user, p_reason: v.reason })) as {
      storage_paths: string[]; other_memberships: number; platform_admin: boolean;
    };
    const admin = adminClient();
    const paths = res.storage_paths ?? [];
    for (let i = 0; i < paths.length; i += 500) await admin.storage.from("captures").remove(paths.slice(i, i + 500));
    if (!res.other_memberships && !res.platform_admin) await admin.auth.admin.deleteUser(v.user).catch(() => undefined);
    revalidatePath("/app", "layout");
    return null;
  }, "Deleted permanently");
}

// ------------------------------------------------------------------ teams and departments

const teamSchema = z.object({
  company: uuid,
  id: uuid.optional(),
  name: z.string().trim().min(2, "Name the team").max(80),
  description: z.string().trim().max(200).optional(),
  lead: uuid.nullable().optional(),
  members: z.array(uuid).max(500).default([]),
});

export async function saveTeam(input: z.input<typeof teamSchema>) {
  return act(teamSchema, input, async (v) => {
    await assertAdmin(v.company);
    const sb = await getSupabase();
    const row = { company_id: v.company, name: v.name, description: v.description || null, lead_user_id: v.lead ?? null };
    const team = (v.id
      ? unwrap(await sb.from("teams").update(row).eq("id", v.id).eq("company_id", v.company).select().single())
      : unwrap(await sb.from("teams").insert(row).select().single()))!;
    const members = new Set(v.members);
    if (v.lead) members.add(v.lead);
    unwrap(await sb.from("team_members").delete().eq("team_id", team.id));
    if (members.size) unwrap(await sb.from("team_members").insert([...members].map((u) => ({ company_id: v.company, team_id: team.id, user_id: u }))));
    revalidatePath("/app", "layout");
    return { id: team.id };
  }, input.id ? "Team saved" : "Team created");
}

export async function deleteTeam(input: { company: string; id: string }) {
  return act(z.object({ company: uuid, id: uuid }), input, async (v) => {
    await assertAdmin(v.company);
    const sb = await getSupabase();
    unwrap(await sb.from("teams").delete().eq("id", v.id).eq("company_id", v.company));
    revalidatePath("/app", "layout");
    return null;
  }, "Team deleted");
}

export async function saveDepartment(input: { company: string; id?: string; name: string }) {
  return act(z.object({ company: uuid, id: uuid.optional(), name: z.string().trim().min(2, "Name the department").max(80) }), input, async (v) => {
    await assertAdmin(v.company);
    const sb = await getSupabase();
    if (v.id) unwrap(await sb.from("departments").update({ name: v.name }).eq("id", v.id).eq("company_id", v.company));
    else unwrap(await sb.from("departments").insert({ company_id: v.company, name: v.name }));
    revalidatePath("/app", "layout");
    return null;
  }, "Department saved");
}

export async function deleteDepartment(input: { company: string; id: string }) {
  return act(z.object({ company: uuid, id: uuid }), input, async (v) => {
    await assertAdmin(v.company);
    const sb = await getSupabase();
    unwrap(await sb.from("memberships").update({ department_id: null }).eq("company_id", v.company).eq("department_id", v.id));
    unwrap(await sb.from("departments").delete().eq("id", v.id).eq("company_id", v.company));
    revalidatePath("/app", "layout");
    return null;
  }, "Department deleted");
}

export async function checkUsername(input: { company: string; username: string }) {
  return act(z.object({ company: uuid, username }), input, async (v) => {
    const sb = await getSupabase();
    return !!unwrap(await sb.rpc("username_available", { p_company: v.company, p_username: v.username }));
  });
}
