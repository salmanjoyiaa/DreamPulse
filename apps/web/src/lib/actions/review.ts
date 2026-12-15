"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { act, unwrap } from "../actions";
import { CAPTURES_BUCKET } from "@dreampulse/db";
import { getSupabase } from "../session";
import { adminClient } from "../supabase/admin";

const schema = z
  .object({
    kind: z.enum(["leave", "correction", "swap", "privacy"]),
    id: z.string().uuid(),
    approve: z.boolean(),
    note: z.string().trim().max(500).optional(),
    /** Leave only: approve as paid (true) or unpaid (false). Default follows the leave type. */
    paid: z.boolean().optional(),
  })
  .refine((v) => v.approve || (v.note && v.note.length >= 3), { path: ["note"], message: "Add a short reason for declining" });

export async function review(input: z.input<typeof schema>) {
  return act(schema, input, async (v) => {
    const sb = await getSupabase();
    const note = v.note || undefined;
    if (v.kind === "leave") unwrap(await sb.rpc("review_leave", { p_id: v.id, p_approve: v.approve, p_note: note, p_paid: v.approve ? v.paid : undefined }));
    if (v.kind === "correction") unwrap(await sb.rpc("review_correction", { p_id: v.id, p_approve: v.approve, p_note: note }));
    if (v.kind === "swap") unwrap(await sb.rpc("review_shift_swap", { p_id: v.id, p_approve: v.approve, p_note: note }));
    if (v.kind === "privacy") {
      const out = unwrap(await sb.rpc("review_privacy", { p_id: v.id, p_approve: v.approve, p_response: note })) as { storage_path?: string | null } | null;
      // The row is marked deleted by the function; remove the image file now rather than at retention.
      if (out?.storage_path) await adminClient().storage.from(CAPTURES_BUCKET).remove([out.storage_path]);
    }
    revalidatePath("/app", "layout");
    return null;
  }, input.approve ? (input.kind === "leave" && input.paid !== undefined ? `Approved as ${input.paid ? "paid" : "unpaid"} leave` : "Approved") : "Declined");
}

export async function setDeviceStatus(input: { device: string; status: "active" | "revoked" }) {
  return act(z.object({ device: z.string().uuid(), status: z.enum(["active", "revoked"]) }), input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("set_device_status", { p_device: v.device, p_status: v.status }));
    revalidatePath("/app", "layout");
    return null;
  }, input.status === "active" ? "Device approved" : "Device revoked. It can no longer send data.");
}
