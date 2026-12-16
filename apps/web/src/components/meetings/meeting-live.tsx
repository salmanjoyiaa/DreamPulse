"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Video } from "lucide-react";
import { Button, toast } from "@dreampulse/ui";
import { joinMeeting, markMeetingsSeen } from "@/lib/actions/meetings";
import { openLive } from "@/lib/supabase/live";
import { useNow } from "@/lib/use-now";

/** The link opens straight away (no pop-up blocker); the visit is recorded alongside. */
export function JoinButton({ id, url, title, startsAt, renderedAt, size = "sm", record = true }: { id: string; url: string; title: string; startsAt: number; renderedAt: number; size?: "sm" | "md"; record?: boolean }) {
  const now = useNow(15_000) ?? renderedAt;
  const soon = startsAt - now <= 10 * 60_000;
  return (
    <Button asChild size={size} variant={soon ? "primary" : "secondary"}>
      <a href={url} target="_blank" rel="noopener noreferrer" onClick={() => void (record && joinMeeting({ id }))} aria-label={`Join ${title}`}>
        <Video /> Join
      </a>
    </Button>
  );
}

/** "in 25 min", "on now", "in 3 h": updates by itself. */
export function StartsIn({ startsAt, endsAt, renderedAt }: { startsAt: number; endsAt: number; renderedAt: number }) {
  const now = useNow(15_000) ?? renderedAt;
  const mins = Math.ceil((startsAt - now) / 60_000);
  if (now >= endsAt) return <>Ended</>;
  if (mins <= 0) return <span className="text-success">On now</span>;
  if (mins < 60) return <span className="text-accent">In {mins} min</span>;
  const hours = Math.round(mins / 60);
  if (hours < 24) return <>In {hours} h</>;
  const days = Math.round(hours / 24);
  return <>In {days === 1 ? "1 day" : `${days} days`}</>;
}

/** Clears the "new meeting" entries in the bell once the meetings page has been opened. */
export function MarkSeen({ companyId, unseen }: { companyId: string; unseen: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (unseen) void markMeetingsSeen({ company: companyId }).then((r) => r.ok && router.refresh());
  }, [companyId, unseen, router]);
  return null;
}

const REMIND_BEFORE = 5 * 60_000;

function once(key: string): boolean {
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, "1");
  } catch {
    // Private mode without storage: the reminder may show again after a reload.
  }
  return true;
}

/**
 * Keeps a signed-in person up to date about meetings on every page: a message as soon as they are
 * invited or something changes, five minutes before the start, and at the start.
 */
export function MeetingAlerts({ companyId, userId, href, meetings }: { companyId: string; userId: string; href: string; meetings: { id: string; title: string; startsAt: number; endsAt: number; url: string }[] }) {
  const router = useRouter();
  const lastNews = useRef(0);

  useEffect(() => {
    return openLive((sb) =>
      sb
        .channel(`meetings:${userId}`)
        .on("postgres_changes", { event: "*", schema: "dreampulse", table: "meeting_attendees", filter: `user_id=eq.${userId}` }, (e) => {
          const row = e.new as { company_id?: string; seen_at?: string | null } | null;
          if (e.eventType !== "DELETE") {
            if (row?.company_id !== companyId || row.seen_at) return; // our own "seen" and "joined" marks
            if (Date.now() - lastNews.current > 5000) {
              lastNews.current = Date.now();
              toast(e.eventType === "INSERT" ? "You have a new meeting" : "A meeting was changed", { action: { label: "View", onClick: () => router.push(href) } });
            }
          }
          router.refresh();
        })
        .subscribe(),
    );
  }, [companyId, userId, href, router]);

  // A string key keeps the timers in place when the page refreshes with the same meetings.
  const key = JSON.stringify(meetings);
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (const m of JSON.parse(key) as typeof meetings) {
      const remind = (kind: "soon" | "now") => {
        if (!once(`dp-meet-${kind}-${m.id}-${m.startsAt}`)) return;
        const mins = Math.max(1, Math.round((m.startsAt - Date.now()) / 60_000));
        toast(kind === "soon" ? `${m.title} starts in ${mins} min` : `${m.title} is starting`, {
          duration: 60_000,
          action: {
            label: "Join",
            onClick: () => {
              window.open(m.url, "_blank", "noopener,noreferrer");
              void joinMeeting({ id: m.id });
            },
          },
        });
        router.refresh();
      };
      const left = m.startsAt - Date.now();
      if (left > 86_400_000 || left < -10 * 60_000) continue;
      if (left > 60_000) timers.push(setTimeout(() => remind("soon"), Math.max(0, left - REMIND_BEFORE)));
      timers.push(setTimeout(() => remind("now"), Math.max(0, left)));
    }
    return () => timers.forEach(clearTimeout);
  }, [key, router]);

  return null;
}
