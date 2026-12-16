"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { act, fail, unwrap } from "../actions";
import { getSession, getSupabase } from "../session";

const schema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name").max(120),
  phone: z.string().regex(/^\+[1-9]\d{6,14}$/, "Enter a valid number with its country code"),
  avatar_path: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webp|jpg)$/).nullable().optional(),
  date_of_birth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter your date of birth").refine(adultDate, "Enter a real date of birth").nullable().optional(),
});

/** A date at least 14 years ago and after 1900. */
function adultDate(v: string) {
  const d = Date.parse(`${v}T00:00:00Z`);
  const limit = new Date();
  limit.setUTCFullYear(limit.getUTCFullYear() - 14);
  return !Number.isNaN(d) && v >= "1900-01-01" && d <= limit.getTime();
}

/** Calls complete_onboarding; a database without birthdays yet (older schema) is called without it. */
async function onboard(sb: Awaited<ReturnType<typeof getSupabase>>, a: { p_full_name: string; p_phone: string; p_avatar_path?: string; p_date_of_birth?: string }) {
  const res = await sb.rpc("complete_onboarding", a);
  if (res.error?.code === "PGRST202" && a.p_date_of_birth) {
    return sb.rpc("complete_onboarding", { p_full_name: a.p_full_name, p_phone: a.p_phone, p_avatar_path: a.p_avatar_path });
  }
  return res;
}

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
    unwrap(await onboard(sb, { p_full_name: v.full_name, p_phone: (v.phone || null) as string, p_avatar_path: v.avatar_path ?? undefined, p_date_of_birth: v.date_of_birth ?? undefined }));
    const { error } = await sb.from("profiles").update({ timezone: v.timezone || null }).eq("id", session!.user_id);
    if (error) fail("Your time zone could not be saved.", "save_failed");
    if (old && v.avatar_path && old !== v.avatar_path) await sb.storage.from("avatars").remove([old]);
    revalidatePath("/", "layout");
    return null;
  }, "Profile saved");
}

/** Account page: date of birth on its own, so birthdays can be celebrated. */
export async function saveBirthday(input: { date_of_birth: string }) {
  return act(z.object({ date_of_birth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter your date of birth").refine(adultDate, "Enter a real date of birth") }), input, async (v) => {
    const sb = await getSupabase();
    unwrap(await sb.rpc("set_my_birthday", { p_date: v.date_of_birth }));
    revalidatePath("/", "layout");
    return null;
  }, "Birthday saved");
}

export async function completeOnboarding(input: z.input<typeof schema>) {
  return act(schema, input, async (v) => {
    const session = await getSession();
    if (!session) fail("Sign in again.", "unauthenticated");
    if (v.avatar_path && !v.avatar_path.startsWith(`${session!.user_id}/`)) fail("Upload your own photo.", "invalid_avatar");
    const sb = await getSupabase();
    // Replace an older photo: remove it after the new one is saved.
    const old = session!.profile?.avatar_path;
    if (!session!.is_super_admin && !session!.memberships.some((m) => m.role === "admin") && !v.date_of_birth) fail("Enter your date of birth.", "invalid_birth_date");
    unwrap(await onboard(sb, { p_full_name: v.full_name, p_phone: v.phone, p_avatar_path: v.avatar_path ?? undefined, p_date_of_birth: v.date_of_birth ?? undefined }));
    if (old && v.avatar_path && old !== v.avatar_path) await sb.storage.from("avatars").remove([old]);
    revalidatePath("/", "layout");
    return null;
  }, "Profile saved");
}
