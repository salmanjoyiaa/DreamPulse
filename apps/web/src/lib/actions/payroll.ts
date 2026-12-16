"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Json } from "@dreampulse/db";
import { act, unwrap } from "../actions";
import { getSupabase } from "../session";

const uuid = z.string().uuid();
const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date");
const amount = z.coerce.number().min(0, "Use 0 or more").max(10_000_000, "That amount is too large");
const done = () => {
  revalidatePath("/app/payroll", "layout");
  revalidatePath("/me/payslips");
  revalidatePath("/app", "layout"); // dashboard reminders and the notification bell
};

const settingsSchema = z.object({
  company: uuid,
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Use a three-letter currency code, like USD"),
  pay_frequency: z.enum(["weekly", "biweekly", "semimonthly", "monthly"]),
  overtime_weekly_hours: z.coerce.number().min(0).max(168),
  overtime_multiplier: z.coerce.number().min(1, "At least 1x").max(3, "At most 3x"),
  leave_hours_per_day: z.coerce.number().min(1).max(24),
  remind_admin: z.boolean(),
  remind_days_before: z.coerce.number().int().min(0).max(14, "At most 14 days before"),
});

const settingsPatch = settingsSchema.partial().required({ company: true });

/** Saves the given settings; anything left out keeps its value. */
export async function savePayrollSettings(input: z.input<typeof settingsPatch>) {
  return act(settingsPatch, input, async ({ company, ...settings }) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("set_payroll_settings", { p_company: company, p_settings: settings as Json }));
    done();
    return null;
  }, "Payroll settings saved");
}

const rateSchema = z.object({ company: uuid, user: uuid, pay_type: z.enum(["hourly", "weekly", "monthly"]), amount, effective_from: ymd });

export async function setPayRate(input: z.input<typeof rateSchema>) {
  return act(rateSchema, input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("set_pay_rate", { p_company: v.company, p_user: v.user, p_pay_type: v.pay_type, p_amount: v.amount, p_effective_from: v.effective_from }));
    done();
    return null;
  }, "Pay rate saved");
}

const runSchema = z.object({ company: uuid, start: ymd, end: ymd, note: z.string().trim().max(300).optional() }).refine((v) => v.end >= v.start, { message: "The period must end after it starts", path: ["end"] });

export async function createPayRun(input: z.input<typeof runSchema>) {
  return act(runSchema, input, async (v) => {
    const sb = await getSupabase();
    const run = unwrap(await sb.rpc("create_payroll_run", { p_company: v.company, p_start: v.start, p_end: v.end, p_note: v.note || undefined })) as { id: string };
    done();
    return { id: run.id };
  }, "Pay run calculated");
}

export async function recalculatePayRun(input: { id: string }) {
  return act(z.object({ id: uuid }), input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("recalculate_payroll_run", { p_run: v.id }));
    done();
    return null;
  }, "Recalculated from the latest time and leave");
}

const lineSchema = z.object({ id: uuid, bonus: amount, deductions: amount, waive_fines: z.boolean().optional(), note: z.string().trim().max(300).optional() });

export async function updatePayLine(input: z.input<typeof lineSchema>) {
  return act(lineSchema, input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("update_payroll_line", { p_line: v.id, p_bonus: v.bonus, p_deductions: v.deductions, p_note: v.note ?? "", p_waive_fines: v.waive_fines }));
    done();
    return null;
  }, "Pay line updated");
}

const STATUS_MESSAGE = { approved: "Approved. Employees can now see their payslips.", paid: "Marked as paid", draft: "Reopened as a draft" } as const;

export async function setPayRunStatus(input: { id: string; status: "approved" | "paid" | "draft" }) {
  return act(z.object({ id: uuid, status: z.enum(["approved", "paid", "draft"]) }), input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("set_payroll_status", { p_run: v.id, p_status: v.status }));
    done();
    return null;
  }, STATUS_MESSAGE[input.status] ?? "Saved");
}

export async function deletePayRun(input: { id: string }) {
  return act(z.object({ id: uuid }), input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("delete_payroll_run", { p_run: v.id }));
    done();
    return null;
  }, "Draft deleted");
}

// ------------------------------------------------------------------ policies
const policySchema = z.object({
  company: uuid,
  id: uuid.optional(),
  name: z.string().trim().min(2, "Give the policy a name").max(80),
  kind: z.enum(["late", "absence", "short_hours"]),
  charge: z.enum(["fixed", "per_minute", "day_percent", "lost_time"]),
  amount,
  grace_minutes: z.coerce.number().int("Use whole minutes").min(0).max(480, "At most 480 minutes"),
  free_times: z.coerce.number().int().min(0).max(31, "At most 31 times"),
  every_times: z.coerce.number().int().min(1, "At least 1").max(31, "At most 31"),
  max_amount: z.coerce.number().positive("Use an amount above 0, or leave it empty").max(10_000_000).nullable(),
  active: z.boolean(),
}).refine((v) => v.charge === "lost_time" || v.amount > 0, { message: "Enter an amount above 0", path: ["amount"] })
  .refine((v) => v.charge !== "day_percent" || v.amount <= 300, { message: "A share of a day can be at most 300%", path: ["amount"] });

export async function savePayPolicy(input: z.input<typeof policySchema>) {
  return act(policySchema, input, async ({ company, id, ...policy }) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("save_payroll_policy", { p_company: company, p_policy: policy as Json, p_id: id }));
    done();
    return null;
  }, input.id ? "Policy updated" : "Policy added");
}

export async function setPayPolicyActive(input: { company: string; id: string; active: boolean }) {
  return act(z.object({ company: uuid, id: uuid, active: z.boolean() }), input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("save_payroll_policy", { p_company: v.company, p_policy: { active: v.active }, p_id: v.id }));
    done();
    return null;
  }, input.active ? "Policy switched on" : "Policy switched off");
}

export async function deletePayPolicy(input: { id: string }) {
  return act(z.object({ id: uuid }), input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("delete_payroll_policy", { p_id: v.id }));
    done();
    return null;
  }, "Policy deleted");
}

// ------------------------------------------------------------------ reminders
const reminderSchema = z.object({
  company: uuid,
  id: uuid.optional(),
  title: z.string().trim().min(2, "Write what you want to be reminded about").max(120),
  cadence: z.enum(["weekly", "monthly"]),
  day: z.coerce.number().int().min(1).max(31),
  active: z.boolean(),
}).refine((v) => v.cadence === "monthly" || v.day <= 7, { message: "Choose a day of the week", path: ["day"] });

export async function savePayReminder(input: z.input<typeof reminderSchema>) {
  return act(reminderSchema, input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("save_payroll_reminder", { p_company: v.company, p_title: v.title, p_cadence: v.cadence, p_day: v.day, p_active: v.active, p_id: v.id }));
    done();
    return null;
  }, input.id ? "Reminder updated" : "Reminder added");
}

export async function completePayReminder(input: { id: string; date: string }) {
  return act(z.object({ id: uuid, date: ymd }), input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("complete_payroll_reminder", { p_id: v.id, p_date: v.date }));
    done();
    return null;
  }, "Done. It comes back on its next day.");
}

export async function deletePayReminder(input: { id: string }) {
  return act(z.object({ id: uuid }), input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("delete_payroll_reminder", { p_id: v.id }));
    done();
    return null;
  }, "Reminder deleted");
}
