"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AUDIT_REASON_MIN_LENGTH } from "@dreampulse/config";
import { CAPTURES_BUCKET } from "@dreampulse/db";
import { act, fail, unwrap } from "../actions";
import { getSupabase } from "../session";
import { adminClient } from "../supabase/admin";

const id = z.string().uuid();
const reason = z.string().trim().min(AUDIT_REASON_MIN_LENGTH, `Give a reason of at least ${AUDIT_REASON_MIN_LENGTH} characters. It is shown to the employee.`).max(300);

/**
 * Reveal one capture. The database records the view (with the reason) in the audit log before
 * returning the path; only then do we mint a signed URL that lives for 60 seconds.
 */
export async function revealCapture(input: { id: string; reason: string }) {
  return act(z.object({ id, reason }), input, async (v) => {
    const sb = await getSupabase();
    const out = unwrap(await sb.rpc("reveal_capture", { p_capture: v.id, p_reason: v.reason })) as { storage_path: string | null };
    if (!out?.storage_path) fail("There is nothing to view for this capture.", "skipped");
    const { data, error } = await adminClient().storage.from(CAPTURES_BUCKET).createSignedUrl(out.storage_path!, 60);
    if (error || !data) fail("The image could not be loaded. Try again.", "storage");
    return { url: data!.signedUrl, expiresAt: Date.now() + 60_000 };
  });
}

export async function flagCapture(input: { id: string; flag: boolean; reason?: string }) {
  return act(z.object({ id, flag: z.boolean(), reason: z.string().trim().max(300).optional() }), input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("flag_capture", { p_capture: v.id, p_flag: v.flag, p_reason: v.reason || undefined }));
    revalidatePath("/app/captures");
    return null;
  }, input.flag ? "Flagged for review" : "Flag removed");
}

export async function deleteCapture(input: { id: string; reason: string }) {
  return act(z.object({ id, reason: z.string().trim().min(3, "Give a reason").max(300) }), input, async (v) => {
    const sb = await getSupabase();
    const path = unwrap(await sb.rpc("delete_capture", { p_capture: v.id, p_reason: v.reason })) as string | null;
    if (path) await adminClient().storage.from(CAPTURES_BUCKET).remove([path]);
    revalidatePath("/app/captures");
    return null;
  }, "Capture deleted");
}
