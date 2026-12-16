import "server-only";
import { cache } from "react";
import { addDays, formatInTz, hhmm, localDate } from "@dreampulse/core";
import type { DreamPulseClient } from "@dreampulse/db";
import type { ShellNotification } from "@/components/shell/app-shell";

export type MyMeeting = {
  id: string;
  title: string;
  agenda: string;
  startsAt: number;
  endsAt: number;
  joinUrl: string | null;
  cancelled: boolean;
  organizer: string | null;
  people: string[];
  isNew: boolean;
  joined: boolean;
};

/** The signed-in person's meetings, soonest first. Empty until the meetings tables exist. */
export const loadMyMeetings = cache(async (sb: DreamPulseClient, companyId: string, days = 1): Promise<MyMeeting[]> => {
  const { data } = await sb.rpc("my_meetings", { p_company: companyId, p_from: new Date(Date.now() - days * 86_400_000).toISOString() });
  return (data ?? []).map((m) => ({
    id: m.id,
    title: m.title,
    agenda: m.agenda,
    startsAt: Date.parse(m.starts_at),
    endsAt: Date.parse(m.ends_at),
    joinUrl: m.join_url,
    cancelled: m.status === "cancelled",
    organizer: m.organizer,
    people: m.people ?? [],
    isNew: !m.seen_at,
    joined: !!m.joined_at,
  }));
});

export type CompanyMeeting = {
  id: string;
  title: string;
  agenda: string;
  startsAt: number;
  endsAt: number;
  joinUrl: string;
  cancelled: boolean;
  createdBy: string | null;
  attendees: { userId: string; seen: boolean; joined: boolean }[];
};

/** Every meeting of the company from the last 60 days on. Null when the meetings tables are missing. */
export async function loadCompanyMeetings(sb: DreamPulseClient, companyId: string): Promise<CompanyMeeting[] | null> {
  const { data, error } = await sb
    .from("meetings")
    .select("*, attendees:meeting_attendees(user_id, seen_at, joined_at)")
    .eq("company_id", companyId)
    .gte("ends_at", new Date(Date.now() - 60 * 86_400_000).toISOString())
    .order("starts_at")
    .limit(500);
  if (error) return null;
  return data.map((m) => ({
    id: m.id,
    title: m.title,
    agenda: m.agenda,
    startsAt: Date.parse(m.starts_at),
    endsAt: Date.parse(m.ends_at),
    joinUrl: m.join_url,
    cancelled: m.status === "cancelled",
    createdBy: m.created_by,
    attendees: m.attendees.map((a) => ({ userId: a.user_id, seen: !!a.seen_at, joined: !!a.joined_at })),
  }));
}

/** "Today", "Tomorrow" or "Thu 18 Dec", in the company time zone. */
export function meetingDay(at: number, tz: string): string {
  const day = localDate(at, tz);
  const today = localDate(Date.now(), tz);
  if (day === today) return "Today";
  if (day === addDays(today, 1)) return "Tomorrow";
  return formatInTz(at, tz, { weekday: "short", day: "numeric", month: "short" });
}

export const meetingWhen = (m: { startsAt: number; endsAt: number }, tz: string) => `${meetingDay(m.startsAt, tz)}, ${hhmm(m.startsAt, tz)}–${hhmm(m.endsAt, tz)}`;

/** Bell entries: anything starting within the hour or running, then news the person has not opened. */
export function meetingNotifications(meetings: MyMeeting[], tz: string, href: string): ShellNotification[] {
  const now = Date.now();
  const out: ShellNotification[] = [];
  for (const m of meetings) {
    if (m.endsAt <= now) continue;
    if (m.cancelled) {
      if (m.isNew) out.push({ id: `meet-${m.id}`, title: `Cancelled: ${m.title}`, detail: meetingWhen(m, tz), href });
    } else if (m.startsAt <= now) out.push({ id: `meet-${m.id}`, title: `${m.title} is on now`, detail: `Until ${hhmm(m.endsAt, tz)}`, href });
    else if (m.startsAt - now <= 3600_000) out.push({ id: `meet-${m.id}`, title: `${m.title} starts at ${hhmm(m.startsAt, tz)}`, detail: m.organizer ? `With ${m.organizer}` : undefined, href });
    else if (m.isNew) out.push({ id: `meet-${m.id}`, title: `Meeting: ${m.title}`, detail: meetingWhen(m, tz), href });
  }
  return out;
}
