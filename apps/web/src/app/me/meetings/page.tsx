import type { Metadata } from "next";
import { Video } from "lucide-react";
import { EmptyState, Panel } from "@dreampulse/ui";
import { JoinButton, MarkSeen } from "@/components/meetings/meeting-live";
import { MeetingRow } from "@/components/meetings/meeting-row";
import { PageHeader } from "@/components/page-header";
import { SegmentedLinks } from "@/components/segmented-links";
import { loadMyMeetings, type MyMeeting } from "@/lib/data/meetings";
import { requireArea } from "@/lib/session";

export const metadata: Metadata = { title: "Meetings" };

export default async function MyMeetingsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { session, supabase, company } = await requireArea("me", "/me/meetings");
  const view = (await searchParams).view === "past" ? "past" : "upcoming";
  const all = await loadMyMeetings(supabase, company.company_id, 60);
  const now = Date.now();
  const upcoming = all.filter((m) => m.endsAt > now);
  const past = all.filter((m) => m.endsAt <= now).reverse();
  const list = view === "past" ? past : upcoming;

  const sub = (m: MyMeeting) => {
    const others = m.people.filter((p) => p !== session.full_name);
    const withWhom = others.length === 0 ? "" : others.length <= 3 ? ` · with ${others.join(", ")}` : ` · with ${others.slice(0, 2).join(", ")} and ${others.length - 2} more`;
    return `${m.organizer ? `From ${m.organizer}` : "From your admin"}${withWhom}`;
  };

  return (
    <>
      <MarkSeen companyId={company.company_id} unseen={all.some((m) => m.isNew)} />
      <PageHeader title="Meetings" description={`Calls you are invited to. Times are in ${company.timezone.replace(/_/g, " ")}.`} />
      <SegmentedLinks
        label="Meetings"
        active={view}
        className="mb-5"
        items={[
          { value: "upcoming", label: "Upcoming", href: "/me/meetings", count: upcoming.filter((m) => !m.cancelled).length },
          { value: "past", label: "Past", href: "/me/meetings?view=past" },
        ]}
      />
      {list.length === 0 ? (
        <Panel>
          <EmptyState icon={<Video />} title={view === "past" ? "No past meetings" : "No meetings coming up"} description="When your admin adds you to a meeting it appears here, with a button to join." />
        </Panel>
      ) : (
        <ul className="space-y-3">
          {list.map((m) => (
            <li key={m.id} className="card p-5">
              <MeetingRow
                meeting={m}
                tz={company.timezone}
                now={now}
                isNew={m.isNew}
                sub={sub(m)}
                actions={m.joinUrl && m.endsAt > now ? <JoinButton id={m.id} url={m.joinUrl} title={m.title} startsAt={m.startsAt} renderedAt={now} size="md" /> : null}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
