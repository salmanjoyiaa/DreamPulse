"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { act, unwrap } from "../actions";
import { getSupabase } from "../session";

const uuid = z.string().uuid();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date");
const iso = z.string().datetime({ offset: true }).optional();
const reason = z.string().trim().min(8, "Add a short reason (8+ characters)").max(500);

const correctionSchema = z
  .object({
    company: uuid,
    kind: z.enum(["missing_clock_out", "add_time", "change_project", "overtime"]),
    work_date: date,
    started_at: iso,
    ended_at: iso,
    project: uuid.optional(),
    time_entry: uuid.optional(),
    minutes: z.coerce.number().int().min(1).max(720).optional(),
    reason,
  })
  .superRefine((v, ctx) => {
    if (v.kind === "add_time" && (!v.started_at || !v.ended_at)) ctx.addIssue({ code: "custom", path: ["started_at"], message: "Enter a start and end time" });
    if (v.kind === "missing_clock_out" && !v.ended_at) ctx.addIssue({ code: "custom", path: ["ended_at"], message: "Enter when you stopped working" });
    if (v.kind === "overtime" && !v.minutes) ctx.addIssue({ code: "custom", path: ["minutes"], message: "Enter the overtime minutes" });
    if (v.kind === "change_project" && (!v.time_entry || !v.project)) ctx.addIssue({ code: "custom", path: ["project"], message: "Pick the block and the project" });
    if (v.started_at && v.ended_at && Date.parse(v.ended_at) <= Date.parse(v.started_at)) ctx.addIssue({ code: "custom", path: ["ended_at"], message: "End must be after start" });
  });

export async function requestCorrection(input: z.input<typeof correctionSchema>) {
  return act(correctionSchema, input, async (v) => {
    const sb = await getSupabase();
    unwrap(
      await sb.rpc("request_correction", {
        p_company: v.company, p_kind: v.kind, p_work_date: v.work_date, p_reason: v.reason,
        p_started_at: v.started_at, p_ended_at: v.ended_at, p_project: v.project, p_time_entry: v.time_entry, p_minutes: v.minutes,
      }),
    );
    revalidatePath("/me", "layout");
    return null;
  }, "Correction sent for approval");
}

const leaveSchema = z
  .object({ company: uuid, leave_type: uuid, starts_on: date, ends_on: date, half_day: z.boolean().default(false), reason: z.string().trim().max(500).default(""), emergency: z.boolean().default(false) })
  .refine((v) => !v.emergency || v.reason.length >= 15, { path: ["reason"], message: "Explain the emergency (15+ characters)" })
  .refine((v) => v.ends_on >= v.starts_on, { path: ["ends_on"], message: "End date must be on or after the start" })
  .refine((v) => !v.half_day || v.starts_on === v.ends_on, { path: ["half_day"], message: "Half days are single days" });

export async function requestLeave(input: z.input<typeof leaveSchema>) {
  return act(leaveSchema, input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("request_leave", { p_company: v.company, p_leave_type: v.leave_type, p_starts_on: v.starts_on, p_ends_on: v.ends_on, p_half_day: v.half_day, p_reason: v.reason, p_emergency: v.emergency }));
    revalidatePath("/me", "layout");
    return null;
  }, input.emergency ? "Emergency request sent. Your admin is notified now." : "Leave request sent");
}

export type LeavePreview = {
  days: number; entitled: number; used: number; pending: number; remaining_after: number; notice_days: number;
  earliest_regular: string; paid: boolean; allow_emergency: boolean; overlap: boolean;
  flags: ("short_notice" | "over_balance" | "too_long" | "past_dates")[];
};

const previewSchema = z.object({ company: uuid, leave_type: uuid, starts_on: date, ends_on: date, half_day: z.boolean().default(false) });

/** Checks dates against the leave policy without sending anything. */
export async function previewLeave(input: z.input<typeof previewSchema>) {
  return act(previewSchema, input, async (v) => {
    const sb = await getSupabase();
    return unwrap(await sb.rpc("leave_preview", { p_company: v.company, p_leave_type: v.leave_type, p_starts_on: v.starts_on, p_ends_on: v.ends_on, p_half_day: v.half_day })) as unknown as LeavePreview;
  });
}

const swapSchema = z.object({ company: uuid, counterpart: uuid, shift_date: date, note: z.string().trim().max(300).optional() });

export async function requestSwap(input: z.input<typeof swapSchema>) {
  return act(swapSchema, input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("request_shift_swap", { p_company: v.company, p_counterpart: v.counterpart, p_shift_date: v.shift_date, p_note: v.note }));
    revalidatePath("/me/requests");
    return null;
  }, "Swap request sent");
}

const privacySchema = z.object({
  company: uuid,
  kind: z.enum(["capture_delete", "data_export", "data_delete"]),
  capture: uuid.optional(),
  reason: z.string().trim().min(8, "Tell us a little more (8+ characters)").max(1000),
});

export async function requestPrivacy(input: z.input<typeof privacySchema>) {
  return act(privacySchema, input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("request_privacy", { p_company: v.company, p_kind: v.kind, p_capture: v.capture, p_reason: v.reason }));
    revalidatePath("/me", "layout");
    return null;
  }, "Request sent. Your admin is notified.");
}

export async function cancelRequest(input: { table: "time_corrections" | "leave_requests" | "shift_swaps" | "privacy_requests"; id: string }) {
  return act(z.object({ table: z.enum(["time_corrections", "leave_requests", "shift_swaps", "privacy_requests"]), id: uuid }), input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("cancel_request", { p_table: v.table, p_id: v.id }));
    revalidatePath("/me", "layout");
    return null;
  }, "Request cancelled");
}

export async function acknowledgePolicy(input: { policy: string }) {
  return act(z.object({ policy: uuid }), input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("acknowledge_policy", { p_policy: v.policy }));
    revalidatePath("/me", "layout");
    return null;
  }, "Thanks. Your acknowledgement is recorded.");
}
