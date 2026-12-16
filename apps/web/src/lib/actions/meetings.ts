"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { parseHHMM, zonedTime } from "@dreampulse/core";
import { act, fail, unwrap } from "../actions";
import { meetingLink } from "../meeting-link";
import { getSession, getSupabase } from "../session";

const uuid = z.string().uuid();

const saveSchema = z.object({
  company: uuid,
  id: uuid.optional(),
  title: z.string().trim().min(2, "Give the meeting a title").max(120),
  agenda: z.string().trim().max(1000).default(""),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Pick a time"),
  minutes: z.coerce.number().int().min(5, "At least 5 minutes").max(720, "At most 12 hours"),
  link: z
    .string()
    .max(2000)
    .transform((v, ctx) => {
      const link = meetingLink(v);
      if (!link || link.length > 500) {
        ctx.addIssue({ code: "custom", message: "Paste the meeting link, for example meet.google.com/abc-defg-hij" });
        return z.NEVER;
      }
      return link;
    }),
  people: z.array(uuid).min(1, "Add at least one person").max(500),
});

/** Creates or updates a meeting. Date and time are in the company time zone. */
export async function saveMeeting(input: z.input<typeof saveSchema>) {
  return act(
    saveSchema,
    input,
    async (v) => {
      const m = (await getSession())?.memberships.find((x) => x.company_id === v.company && x.role === "admin");
      if (!m) fail("You are not an admin of this company.", "forbidden");
      const sb = await getSupabase();
      const id = unwrap(
        await sb.rpc("save_meeting", {
          p_company: v.company,
          p_id: v.id,
          p_title: v.title,
          p_agenda: v.agenda,
          p_starts_at: zonedTime(v.date, parseHHMM(v.time), m.timezone).toISOString(),
          p_minutes: v.minutes,
          p_join_url: v.link,
          p_attendees: v.people,
        }),
      );
      revalidatePath("/app", "layout");
      return { id };
    },
    input.id ? "Meeting updated" : "Meeting created. Everyone you added has been notified.",
  );
}

export async function cancelMeeting(input: { id: string }) {
  return act(z.object({ id: uuid }), input, async (v) => {
    unwrap(await (await getSupabase()).rpc("cancel_meeting", { p_meeting: v.id }));
    revalidatePath("/app", "layout");
    return null;
  }, "Meeting cancelled. Attendees have been notified.");
}

/** Records that the person opened the link. The browser opens it itself. */
export async function joinMeeting(input: { id: string }) {
  return act(z.object({ id: uuid }), input, async (v) => {
    unwrap(await (await getSupabase()).rpc("join_meeting", { p_meeting: v.id }));
    return null;
  });
}

export async function markMeetingsSeen(input: { company: string }) {
  return act(z.object({ company: uuid }), input, async (v) => {
    unwrap(await (await getSupabase()).rpc("mark_meetings_seen", { p_company: v.company }));
    return null;
  });
}
