"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { act, fail, unwrap } from "../actions";
import { getSession, getSupabase } from "../session";

const schema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name").max(120),
  phone: z.string().regex(/^\+[1-9]\d{6,14}$/, "Enter a valid number with its country code"),
  avatar_path: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webp|jpg)$/).nullable().optional(),
});

const accountSchema = schema.extend({
  phone: z.string().trim().transform((v) => v.replace(/[\s\-().]/g, "")).pipe(z.string().regex(/^(\+[1-9]\d{6,14})?$/, "Enter the number with its country code, like +14155550123")),
  timezone: z.string().max(64).optional(),
});

/** Account page: name, phone, time zone and photo in one save. */
export async function updateAccount(input: z.input<typeof accountSchema>) {
  return act(accountSchema, input, async (v) => {
    const session = await getSession();
    if (!session) fail("Sign in again.", "unauthenticated");
    if (v.avatar_path && !v.avatar_path.startsWith(`${session!.user_id}/`)) fail("Upload your own photo.", "invalid_avatar");
    const sb = await getSupabase();
    const old = session!.profile?.avatar_path;
    unwrap(await sb.rpc("complete_onboarding", { p_full_name: v.full_name, p_phone: (v.phone || null) as string, p_avatar_path: v.avatar_path ?? undefined }));
    const { error } = await sb.from("profiles").update({ timezone: v.timezone || null }).eq("id", session!.user_id);
    if (error) fail("Your time zone could not be saved.", "save_failed");
    if (old && v.avatar_path && old !== v.avatar_path) await sb.storage.from("avatars").remove([old]);
    revalidatePath("/", "layout");
    return null;
  }, "Profile saved");
}

export async function completeOnboarding(input: z.input<typeof schema>) {
  return act(schema, input, async (v) => {
    const session = await getSession();
    if (!session) fail("Sign in again.", "unauthenticated");
    if (v.avatar_path && !v.avatar_path.startsWith(`${session!.user_id}/`)) fail("Upload your own photo.", "invalid_avatar");
    const sb = await getSupabase();
    // Replace an older photo: remove it after the new one is saved.
    const old = session!.profile?.avatar_path;
    unwrap(await sb.rpc("complete_onboarding", { p_full_name: v.full_name, p_phone: v.phone, p_avatar_path: v.avatar_path ?? undefined }));
    if (old && v.avatar_path && old !== v.avatar_path) await sb.storage.from("avatars").remove([old]);
    revalidatePath("/", "layout");
    return null;
  }, "Profile saved");
}
