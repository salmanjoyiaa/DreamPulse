import type { Metadata } from "next";
import { CalendarPlus, Video } from "lucide-react";
import { formatInTz, hhmm, localDate } from "@dreampulse/core";
import { AvatarStack, Chip, EmptyState, Panel } from "@dreampulse/ui";
import { JoinButton, MarkSeen } from "@/components/meetings/meeting-live";
import { MeetingRow } from "@/components/meetings/meeting-row";
import { PageHeader } from "@/components/page-header";
import { SegmentedLinks } from "@/components/segmented-links";
import { loadMembers } from "@/lib/data/admin";
import { loadCompanyMeetings, loadMyMeetings, meetingDay, type CompanyMeeting } from "@/lib/data/meetings";
import { requireArea } from "@/lib/session";
import { MeetingEditor, MeetingMenu } from "./meetings-client";

export const metadata: Metadata = { title: "Meetings" };

export default async function MeetingsPage({ searchParams }: { searchParams: Promise<{ view?: string; new?: string }> }) {
  const { session, supabase, company } = await requireArea("app", "/app/meetings");
  const sp = await searchParams;
  const C = company.company_id;
  const tz = company.timezone;
  const now = Date.now();
  const [members, all, mine] = await Promise.all([loadMembers(supabase, C, { includeInactive: true }), loadCompanyMeetings(supabase, C), loadMyMeetings(supabase, C)]);
  const nameOf = new Map(members.map((m) => [m.user_id, m.name]));
  const people = members.filter((m) => m.status === "active" && m.user_id !== session.user_id).map((m) => ({ value: m.user_id, label: m.name }));
  const view = sp.view === "past" ? "past" : "upcoming";
  const upcoming = (all ?? []).filter((m) => m.endsAt > now && !m.cancelled);
  const past = (all ?? []).filter((m) => m.endsAt <= now || m.cancelled).reverse();
  const defaults = { date: localDate(now, tz), tz };

  const names = (m: CompanyMeeting) => m.attendees.map((a) => nameOf.get(a.userId) ?? "Former member").sort((a, b) => a.localeCompare(b));
  const days = [...new Set(upcoming.map((m) => meetingDay(m.startsAt, tz)))];

  return (
    <>
      <MarkSeen companyId={C} unseen={mine.some((m) => m.isNew)} />
      <PageHeader
        title="Meetings"
        description="Invite people to a call. They are notified at once and join from their own dashboard."
        actions={all ? <MeetingEditor companyId={C} people={people} defaults={defaults} startOpen={sp.new === "1"} /> : null}
      />
      {!all ? (
        <Panel>
          <EmptyState icon={<Video />} title="Meetings are being set up" description="This feature needs a database update that has not been applied yet. Ask your DreamPulse contact." />
        </Panel>
      ) : (
        <>
          <SegmentedLinks
            label="Meetings"
            active={view}
            className="mb-5"
            items={[
              { value: "upcoming", label: "Upcoming", href: "/app/meetings", count: upcoming.length },
              { value: "past", label: "Past and cancelled", href: "/app/meetings?view=past" },
            ]}
          />
          {view === "upcoming" ? (
            upcoming.length === 0 ? (
              <Panel>
                <EmptyState icon={<CalendarPlus />} title="No meetings planned" description="Create one, add the people who should come and paste a Google Meet link." />
              </Panel>
            ) : (
              <div className="space-y-7">
                {days.map((day) => (
                  <section key={day} aria-label={day}>
                    <h2 className="mb-3 text-sm font-medium text-muted">{day}</h2>
                    <ul className="space-y-3">
                      {upcoming
                        .filter((m) => meetingDay(m.startsAt, tz) === day)
                        .map((m) => {
                          const joined = m.attendees.filter((a) => a.joined).length;
                          const seen = m.attendees.filter((a) => a.seen).length;
                          const who = names(m);
                          return (
                            <li key={m.id} className="card p-5">
                              <MeetingRow
                                meeting={m}
                                tz={tz}
                                now={now}
                                people={
                                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] text-muted">
                                    <AvatarStack names={who} max={6} size={28} />
                                    <span>{who.length <= 3 ? who.join(", ") : `${who.length} people`}</span>
                                    <span>{joined ? `${joined} of ${who.length} joined` : `${seen} of ${who.length} have seen it`}</span>
                                  </div>
                                }
                                actions={
                                  <>
                                    <JoinButton id={m.id} url={m.joinUrl} title={m.title} startsAt={m.startsAt} renderedAt={now} size="md" record={m.attendees.some((a) => a.userId === session.user_id)} />
                                    <MeetingMenu
                                      companyId={C}
                                      people={people}
                                      defaults={defaults}
                                      meeting={{
                                        id: m.id,
                                        title: m.title,
                                        agenda: m.agenda,
                                        link: m.joinUrl,
                                        date: localDate(m.startsAt, tz),
                                        time: hhmm(m.startsAt, tz),
                                        minutes: Math.round((m.endsAt - m.startsAt) / 60_000),
                                        people: m.attendees.map((a) => a.userId),
                                      }}
                                    />
                                  </>
                                }
                              />
                            </li>
                          );
                        })}
                    </ul>
                  </section>
                ))}
              </div>
            )
          ) : past.length === 0 ? (
            <Panel>
              <EmptyState icon={<Video />} title="Nothing here yet" description="Meetings from the last 60 days are listed here once they are over." />
            </Panel>
          ) : (
            <Panel bodyClassName="-m-5 overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <caption className="sr-only">Past and cancelled meetings</caption>
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted">
                    <th scope="col" className="px-5 py-3.5 font-normal">Meeting</th>
                    <th scope="col" className="px-3 py-3.5 font-normal">When</th>
                    <th scope="col" className="px-3 py-3.5 font-normal">People</th>
                    <th scope="col" className="px-3 py-3.5 font-normal">Organised by</th>
                    <th scope="col" className="px-5 py-3.5 text-right font-normal">Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {past.map((m) => {
                    const who = names(m);
                    return (
                      <tr key={m.id} className="border-b border-border/70 last:border-0">
                        <td className="px-5 py-3.5 font-medium text-fg">{m.title}</td>
                        <td className="px-3 py-3.5 whitespace-nowrap text-muted tabular">
                          {formatInTz(m.startsAt, tz, { weekday: "short", day: "numeric", month: "short" })}, {hhmm(m.startsAt, tz)}–{hhmm(m.endsAt, tz)}
                        </td>
                        <td className="px-3 py-3.5">
                          <AvatarStack names={who} max={4} size={26} />
                        </td>
                        <td className="px-3 py-3.5 text-muted">{m.createdBy ? (nameOf.get(m.createdBy) ?? "—") : "—"}</td>
                        <td className="px-5 py-3.5 text-right">
                          {m.cancelled ? <Chip tone="danger">Cancelled</Chip> : <span className="text-fg tabular">{m.attendees.filter((a) => a.joined).length} of {m.attendees.length}</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Panel>
          )}
        </>
      )}
    </>
  );
}
