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
};

const settingsSchema = z.object({
  company: uuid,
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Use a three-letter currency code, like USD"),
  pay_frequency: z.enum(["weekly", "biweekly", "semimonthly", "monthly"]),
  overtime_weekly_hours: z.coerce.number().min(0).max(168),
  overtime_multiplier: z.coerce.number().min(1, "At least 1x").max(3, "At most 3x"),
  leave_hours_per_day: z.coerce.number().min(1).max(24),
});

export async function savePayrollSettings(input: z.input<typeof settingsSchema>) {
  return act(settingsSchema, input, async ({ company, ...settings }) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("set_payroll_settings", { p_company: company, p_settings: settings as Json }));
    done();
    return null;
  }, "Payroll settings saved");
}

const rateSchema = z.object({ company: uuid, user: uuid, pay_type: z.enum(["hourly", "monthly"]), amount, effective_from: ymd });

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

const lineSchema = z.object({ id: uuid, bonus: amount, deductions: amount, note: z.string().trim().max(300).optional() });

export async function updatePayLine(input: z.input<typeof lineSchema>) {
  return act(lineSchema, input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("update_payroll_line", { p_line: v.id, p_bonus: v.bonus, p_deductions: v.deductions, p_note: v.note ?? "" }));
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
