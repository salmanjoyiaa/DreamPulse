"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { CAPTURES_BUCKET } from "@dreampulse/db";
import { act, unwrap } from "../actions";
import { getSupabase } from "../session";
import { adminClient } from "../supabase/admin";

const id = z.string().uuid();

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
