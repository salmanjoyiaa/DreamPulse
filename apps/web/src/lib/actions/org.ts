"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { localDate, addDays } from "@dreampulse/core";
import { act, fail, unwrap } from "../actions";
import { getSession, getSupabase } from "../session";

const uuid = z.string().uuid();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date");
const hhmm = z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM");
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a colour");

async function assertAdmin(companyId: string) {
  const s = await getSession();
  const m = s?.memberships.find((x) => x.company_id === companyId && x.role === "admin");
  if (!s || !m) fail("You are not an admin of this company.", "forbidden");
  return m;
}
const done = () => revalidatePath("/app", "layout");

// ------------------------------------------------------------------ leave
const leaveTypeSchema = z.object({
  company: uuid,
  id: uuid.optional(),
  name: z.string().trim().min(2).max(60),
  color,
  paid: z.boolean(),
  annual_days: z.coerce.number().min(0).max(365),
  notice_days: z.coerce.number().int().min(0).max(365),
  carry_over_days: z.coerce.number().min(0).max(365),
  is_active: z.boolean().default(true),
  allow_emergency: z.boolean().default(true),
  max_days_per_request: z.coerce.number().min(0.5).max(365).nullable().optional(),
});
export async function saveLeaveType(input: z.input<typeof leaveTypeSchema>) {
  return act(leaveTypeSchema, input, async (v) => {
    await assertAdmin(v.company);
    const sb = await getSupabase();
    const row = { company_id: v.company, name: v.name, color: v.color, paid: v.paid, annual_days: v.annual_days, notice_days: v.notice_days, carry_over_days: v.carry_over_days, is_active: v.is_active, allow_emergency: v.allow_emergency, max_days_per_request: v.max_days_per_request ?? null };
    if (v.id) unwrap(await sb.from("leave_types").update(row).eq("id", v.id).eq("company_id", v.company));
    else unwrap(await sb.from("leave_types").insert(row));
    done();
    return null;
  }, "Leave type saved");
}

export async function saveHoliday(input: { company: string; on_date: string; name: string }) {
  return act(z.object({ company: uuid, on_date: date, name: z.string().trim().min(2).max(80) }), input, async (v) => {
    await assertAdmin(v.company);
    const sb = await getSupabase();
    unwrap(await sb.from("holidays").insert({ company_id: v.company, on_date: v.on_date, name: v.name }));
    done();
    return null;
  }, "Holiday added");
}

export async function deleteHoliday(input: { company: string; id: string }) {
  return act(z.object({ company: uuid, id: uuid }), input, async (v) => {
    await assertAdmin(v.company);
    const sb = await getSupabase();
    unwrap(await sb.from("holidays").delete().eq("id", v.id).eq("company_id", v.company));
    done();
    return null;
  }, "Holiday removed");
}

// ------------------------------------------------------------------ shifts
const shiftSchema = z.object({
  company: uuid,
  id: uuid.optional(),
  name: z.string().trim().min(2).max(60),
  starts_at: hhmm,
  ends_at: hhmm,
  break_minutes: z.coerce.number().int().min(0).max(240),
  weekdays: z.array(z.number().int().min(0).max(6)).min(1, "Pick at least one day"),
});
export async function saveShift(input: z.input<typeof shiftSchema>) {
  return act(shiftSchema, input, async (v) => {
    await assertAdmin(v.company);
    const sb = await getSupabase();
    const row = { company_id: v.company, name: v.name, starts_at: v.starts_at, ends_at: v.ends_at, break_minutes: v.break_minutes, weekdays: [...new Set(v.weekdays)].sort() };
    const saved = (v.id
      ? unwrap(await sb.from("shifts").update(row).eq("id", v.id).eq("company_id", v.company).select("id").single())
      : unwrap(await sb.from("shifts").insert(row).select("id").single()))!;
    done();
    return { id: saved.id };
  }, "Shift saved");
}

export async function deleteShift(input: { company: string; id: string }) {
  return act(z.object({ company: uuid, id: uuid }), input, async (v) => {
    await assertAdmin(v.company);
    const sb = await getSupabase();
    const { count } = await sb.from("shift_assignments").select("id", { count: "exact", head: true }).eq("shift_id", v.id).is("effective_to", null);
    if (count) fail(`${count} people are on this shift. Move them first.`, "in_use");
    unwrap(await sb.from("shift_assignments").delete().eq("shift_id", v.id).eq("company_id", v.company));
    unwrap(await sb.from("shifts").delete().eq("id", v.id).eq("company_id", v.company));
    done();
    return null;
  }, "Shift deleted");
}

/** Moves people to a shift from a date: closes their current weekday assignment the day before. */
export async function assignShift(input: { company: string; shift: string; users: string[]; from?: string }) {
  return act(z.object({ company: uuid, shift: uuid, users: z.array(uuid).min(1, "Pick at least one person").max(500), from: date.optional() }), input, async (v) => {
    const m = await assertAdmin(v.company);
    const sb = await getSupabase();
    const from = v.from ?? localDate(Date.now(), m.timezone);
    const { data: shift } = await sb.from("shifts").select("weekdays").eq("id", v.shift).single();
    const target = new Set((shift?.weekdays as number[] | undefined) ?? []);
    const { data: current } = await sb.from("shift_assignments").select("id, user_id, effective_from, shift:shifts(weekdays)").eq("company_id", v.company).in("user_id", v.users).is("effective_to", null);
    for (const a of current ?? []) {
      const overlaps = ((a.shift?.weekdays as number[] | undefined) ?? []).some((d) => target.has(d));
      if (!overlaps) continue; // keep e.g. a Saturday cover shift alongside a weekday shift
      if (a.effective_from >= from) unwrap(await sb.from("shift_assignments").delete().eq("id", a.id));
      else unwrap(await sb.from("shift_assignments").update({ effective_to: addDays(from, -1) }).eq("id", a.id));
    }
    unwrap(await sb.from("shift_assignments").insert(v.users.map((u) => ({ company_id: v.company, user_id: u, shift_id: v.shift, effective_from: from }))));
    done();
    return null;
  }, "Shift assigned");
}

// ------------------------------------------------------------------ projects
const projectSchema = z.object({
  company: uuid,
  id: uuid.optional(),
  name: z.string().trim().min(2).max(80),
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,8}$/, "2–8 letters or digits"),
  color,
  owner: uuid.nullable().optional(),
  team: uuid.nullable().optional(),
  budget_hours: z.coerce.number().int().min(0).max(100000).nullable().optional(),
  due_on: date.nullable().optional(),
  billable: z.boolean().default(false),
  allow_unassigned: z.boolean().default(false),
  status: z.enum(["active", "paused", "archived"]).default("active"),
  people: z.array(uuid).max(500).default([]),
});
export async function saveProject(input: z.input<typeof projectSchema>) {
  return act(projectSchema, input, async (v) => {
    await assertAdmin(v.company);
    const sb = await getSupabase();
    const row = {
      company_id: v.company, name: v.name, code: v.code, color: v.color, owner_user_id: v.owner ?? null, team_id: v.team ?? null,
      budget_hours: v.budget_hours || null, due_on: v.due_on || null, billable: v.billable, allow_unassigned: v.allow_unassigned, status: v.status,
    };
    const project = (v.id
      ? unwrap(await sb.from("projects").update(row).eq("id", v.id).eq("company_id", v.company).select("id").single())
      : unwrap(await sb.from("projects").insert(row).select("id").single()))!;
    // Assignments: the team (if any) plus the picked people.
    unwrap(await sb.from("project_assignments").delete().eq("project_id", project.id));
    const rows = [
      ...(v.team ? [{ company_id: v.company, project_id: project.id, team_id: v.team }] : []),
      ...v.people.map((u) => ({ company_id: v.company, project_id: project.id, user_id: u })),
    ];
    if (rows.length) unwrap(await sb.from("project_assignments").insert(rows));
    done();
    return { id: project.id };
  }, input.id ? "Project saved" : "Project created");
}

/** Deletes a project with no logged time; otherwise the database asks for archiving instead. */
export async function deleteProject(input: { company: string; id: string }) {
  return act(z.object({ company: uuid, id: uuid }), input, async (v) => {
    await assertAdmin(v.company);
    const sb = await getSupabase();
    unwrap(await sb.rpc("delete_project", { p_project: v.id }));
    done();
    return null;
  }, "Project deleted");
}

// ------------------------------------------------------------------ activity rules
export async function saveAppRule(input: { company: string; kind: "app" | "site"; pattern: string; category: "work" | "neutral" | "unclassified" }) {
  return act(
    z.object({ company: uuid, kind: z.enum(["app", "site"]), pattern: z.string().trim().min(2).max(120), category: z.enum(["work", "neutral", "unclassified"]) }),
    input,
    async (v) => {
      await assertAdmin(v.company);
      const sb = await getSupabase();
      unwrap(
        await sb
          .from("app_rules")
          .upsert({ company_id: v.company, kind: v.kind, pattern: v.kind === "site" ? v.pattern.toLowerCase() : v.pattern, category: v.category }, { onConflict: "company_id,kind,pattern" }),
      );
      done();
      return null;
    },
    "Category saved",
  );
}

export async function deleteAppRule(input: { company: string; id: string }) {
  return act(z.object({ company: uuid, id: uuid }), input, async (v) => {
    await assertAdmin(v.company);
    const sb = await getSupabase();
    unwrap(await sb.from("app_rules").delete().eq("id", v.id).eq("company_id", v.company));
    done();
    return null;
  }, "Rule removed");
}

// ------------------------------------------------------------------ company settings
export async function saveCompanySettings(input: { company: string; name: string; timezone: string; require_mfa: boolean }) {
  return act(
    z.object({
      company: uuid,
      name: z.string().trim().min(2).max(120),
      timezone: z.string().refine((tz) => {
        try {
          new Intl.DateTimeFormat("en", { timeZone: tz });
          return true;
        } catch {
          return false;
        }
      }, "Unknown time zone"),
      require_mfa: z.boolean(),
    }),
    input,
    async (v) => {
      const m = await assertAdmin(v.company);
      if (!m.is_owner && v.require_mfa === false && m.require_mfa) fail("Only the owner can turn off two-step verification.", "owner_only");
      const sb = await getSupabase();
      unwrap(await sb.from("companies").update({ name: v.name, timezone: v.timezone, require_mfa: v.require_mfa }).eq("id", v.company));
      done();
      return null;
    },
    "Settings saved",
  );
}

// ------------------------------------------------------------------ one person's timetable
const personScheduleSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("shift"), company: uuid, user: uuid, from: date, shift: uuid }),
  z.object({
    mode: z.literal("custom"), company: uuid, user: uuid, from: date,
    name: z.string().trim().min(2).max(60), starts_at: hhmm, ends_at: hhmm,
    break_minutes: z.coerce.number().int().min(0).max(240),
    weekdays: z.array(z.number().int().min(0).max(6)).min(1, "Pick at least one day"),
  }),
  z.object({ mode: z.literal("none"), company: uuid, user: uuid, from: date }),
]);

/**
 * Sets one employee's working hours from a date: a company shift, their own personal hours, or none.
 * Their earlier schedule ends the day before; past days keep the goals they had.
 */
export async function setPersonSchedule(input: z.input<typeof personScheduleSchema>) {
  return act(personScheduleSchema, input, async (v) => {
    await assertAdmin(v.company);
    const sb = await getSupabase();
    const { data: member } = await sb.from("memberships").select("role").eq("company_id", v.company).eq("user_id", v.user).maybeSingle();
    if (!member) fail("This person is not in your company.", "not_found");
    if (member!.role === "admin") fail("Admins do not clock in, so they have no timetable.", "admin");

    let shiftId: string | null = null;
    if (v.mode === "shift") {
      const { data: s } = await sb.from("shifts").select("id").eq("id", v.shift).eq("company_id", v.company).maybeSingle();
      if (!s) fail("That shift no longer exists.", "not_found");
      shiftId = s!.id;
    } else if (v.mode === "custom") {
      const row = { company_id: v.company, name: v.name, starts_at: v.starts_at, ends_at: v.ends_at, break_minutes: v.break_minutes, weekdays: [...new Set(v.weekdays)].sort(), personal_for: v.user };
      const { data: mine } = await sb.from("shifts").select("id").eq("company_id", v.company).eq("personal_for", v.user).maybeSingle();
      const { data: clash } = await sb.from("shifts").select("id").eq("company_id", v.company).eq("name", v.name).neq("id", mine?.id ?? "00000000-0000-0000-0000-000000000000").maybeSingle();
      if (clash) fail("Another shift already has this name. Pick a different one.", "name_taken");
      shiftId = mine
        ? unwrap(await sb.from("shifts").update(row).eq("id", mine.id).select("id").single())!.id
        : unwrap(await sb.from("shifts").insert(row).select("id").single())!.id;
    }

    // End whatever they were on; anything that had not started yet is removed.
    const { data: current } = await sb.from("shift_assignments").select("id, effective_from").eq("company_id", v.company).eq("user_id", v.user).or(`effective_to.is.null,effective_to.gte.${v.from}`);
    for (const a of current ?? []) {
      if (a.effective_from >= v.from) unwrap(await sb.from("shift_assignments").delete().eq("id", a.id));
      else unwrap(await sb.from("shift_assignments").update({ effective_to: addDays(v.from, -1) }).eq("id", a.id));
    }
    if (shiftId) unwrap(await sb.from("shift_assignments").insert({ company_id: v.company, user_id: v.user, shift_id: shiftId, effective_from: v.from }));
    done();
    return null;
  }, "Timetable saved");
}
