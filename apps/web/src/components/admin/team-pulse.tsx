import Link from "next/link";
import { ago } from "@dreampulse/core";
import { Avatar, cn } from "@dreampulse/ui";
import type { RosterRow } from "@/lib/data/admin";

type Bucket = { key: string; label: string; ring: string; dot: string; pulse?: boolean };
const BUCKETS: Bucket[] = [
  { key: "working", label: "Working", ring: "ring-success", dot: "bg-success", pulse: true },
  { key: "break", label: "On break", ring: "ring-accent", dot: "bg-accent" },
  { key: "idle", label: "Idle", ring: "ring-violet", dot: "bg-violet" },
  { key: "missing", label: "Shift started, not in", ring: "ring-danger", dot: "bg-danger", pulse: true },
  { key: "leave", label: "On leave", ring: "ring-[#E8527A]/60", dot: "bg-[#E8527A]" },
  { key: "off", label: "Not started / offline", ring: "ring-white/10", dot: "bg-[#6b6561]" },
];

function bucketOf(r: RosterRow, now: number): string {
  const s = r.live?.status ?? "not_started";
  if (s === "working") return "working";
  if (s === "on_break") return "break";
  if (s === "idle" || s === "auto_break") return "idle";
  if (s === "on_leave") return "leave";
  if (!r.firstIn && r.schedule && r.schedule.startAt + 5 * 60_000 < now && now < r.schedule.endAt) return "missing";
  return "off";
}

/** Everyone in the company at a glance: photo, live state colour, and who is missing from their shift. */
export function TeamPulse({ roster, now }: { roster: RosterRow[]; now: number }) {
  const by = new Map<string, RosterRow[]>();
  for (const r of roster) {
    const b = bucketOf(r, now);
    by.set(b, [...(by.get(b) ?? []), r]);
  }
  return (
    <section className="card p-5 sm:p-6" aria-labelledby="team-pulse">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="team-pulse" className="text-base font-medium text-fg">Team pulse</h2>
          <p className="text-xs text-muted">Live, updates as people clock in, pause and finish</p>
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
          {BUCKETS.map((b) => (
            <li key={b.key} className="flex items-center gap-1.5">
              <span className={cn("size-2 rounded-full", b.dot)} aria-hidden="true" />
              {b.label} <span className="text-fg tabular">{by.get(b.key)?.length ?? 0}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-5 flex flex-wrap gap-x-6 gap-y-5">
        {BUCKETS.filter((b) => by.get(b.key)?.length).map((b) => (
          <div key={b.key} className="min-w-0">
            <p className="mb-2 text-[11px] font-medium tracking-wide text-faint uppercase">{b.label}</p>
            <ul className="flex flex-wrap gap-2">
              {by.get(b.key)!.map((r) => {
                const since = r.live?.since ? ago(Date.parse(r.live.since), now) : null;
                const tip = `${r.name} · ${b.label}${since ? ` · ${since}` : ""}${r.project ? ` · ${r.project}` : ""}`;
                return (
                  <li key={r.user_id}>
                    <Link href={`/app/people/${r.user_id}`} title={tip} className="group relative block rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary">
                      <span className={cn("block rounded-full p-[2px] ring-2 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-105", b.ring, b.key === "off" && "opacity-60 grayscale-[.6]")}>
                        <Avatar name={r.name} src={r.avatar} size={38} />
                      </span>
                      <span className="sr-only">{tip}</span>
                      {b.pulse ? (
                        <span className={cn("absolute -right-0.5 -bottom-0.5 size-3 rounded-full ring-2 ring-[#161210]", b.dot)} aria-hidden="true">
                          <span className={cn("absolute inset-0 animate-ping rounded-full opacity-70 motion-reduce:hidden", b.dot)} style={{ animationDuration: "2s" }} />
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
