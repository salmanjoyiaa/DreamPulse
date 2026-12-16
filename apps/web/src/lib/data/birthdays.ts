import "server-only";
import type { DreamPulseClient } from "@dreampulse/db";
import { signAvatars } from "../avatars";

export type Birthday = { userId: string; name: string; avatar: string | null; role: string; date: string; daysAway: number };

/**
 * Birthdays today and in the next `days` days, and who the company's wishes come from (the owner).
 * Colleagues get the date of the next birthday only, never the year. An older database without
 * birthdays returns nothing.
 */
export async function loadBirthdays(sb: DreamPulseClient, companyId: string, days = 7): Promise<{ list: Birthday[]; from: string | null }> {
  const [list, sender] = await Promise.all([
    sb.rpc("upcoming_birthdays", { p_company: companyId, p_days: days }),
    sb.rpc("company_sender", { p_company: companyId }),
  ]);
  if (list.error || !list.data) return { list: [], from: null };
  const photos = await signAvatars(sb, list.data.map((b) => b.avatar_path));
  return {
    list: list.data.map((b) => ({ userId: b.user_id, name: b.full_name, avatar: b.avatar_path ? (photos.get(b.avatar_path) ?? null) : null, role: b.role, date: b.next_birthday, daysAway: b.days_away })),
    from: (sender.data as string | null) ?? null,
  };
}
