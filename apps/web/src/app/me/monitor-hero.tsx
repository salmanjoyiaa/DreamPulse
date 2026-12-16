"use client";
import { useMemo } from "react";
import Link from "next/link";
import { Laptop, MonitorDown } from "lucide-react";
import { ago, buildSegments, clock, hm, hhmm, pace, type Entry } from "@dreampulse/core";
import { Button, Chip, Pulse, Ring } from "@dreampulse/ui";
import { useNow } from "@/lib/use-now";

export type MonitorProps = {
  tz: string;
  entries: Entry[];
  openKind: "work" | "break" | "auto_break" | "idle" | null;
  openStartedAt: number | null;
  projectName: string | null;
  baseWorkSeconds: number; // work seconds today excluding the open entry
  goalSeconds: number;
  shift: { name: string; start: string; end: string; startAt: number; endAt: number } | null;
  firstIn: number | null;
  /** The computer the desktop app runs on, if one is enrolled. */
  device: { name: string; status: string; lastSeen: number | null } | null;
  /** Server time when the page rendered; the clock starts here until the client ticks. */
  renderedAt: number;
};

const STATE: Record<NonNullable<MonitorProps["openKind"]> | "off", { label: string; tone: "success" | "warning" | "violet" | "neutral" }> = {
  work: { label: "Working", tone: "success" },
  break: { label: "On break", tone: "warning" },
  auto_break: { label: "Auto-break", tone: "violet" },
  idle: { label: "Paused", tone: "violet" },
  off: { label: "Not clocked in", tone: "neutral" },
};

/** Today at a glance. Read-only: clocking in, breaks and projects are handled in the desktop app. */
export function MonitorHero(p: MonitorProps) {
  const now = useNow();
  const t = now ?? p.renderedAt;
  const sinceOpen = p.openStartedAt ? Math.max(0, Math.floor((t - p.openStartedAt) / 1000)) : 0;
  const liveWork = p.baseWorkSeconds + (p.openKind === "work" ? sinceOpen : 0);
  const state = STATE[p.openKind ?? "off"];
  const progress = p.goalSeconds ? Math.min(100, Math.round((liveWork / p.goalSeconds) * 100)) : 0;
  const goal = pace(liveWork, p.goalSeconds, new Date(t), p.openKind === "work");

  const windowStart = useMemo(() => {
    const first = p.entries[0]?.start;
    const base = p.shift?.startAt ?? (first ?? p.renderedAt) - 3600_000;
    return Math.min(base - 30 * 60_000, first ?? Infinity);
  }, [p.entries, p.shift, p.renderedAt]);
  const windowEnd = useMemo(() => Math.max((p.shift?.endAt ?? windowStart + 9 * 3600_000) + 30 * 60_000, (now ?? 0) + 15 * 60_000), [p.shift, windowStart, now]);
  const segments = useMemo(() => (now ? buildSegments(p.entries, windowStart, windowEnd, now) : []), [p.entries, windowStart, windowEnd, now]);
  const axis = useMemo(() => {
    const out: { at: number; label: string }[] = [];
    const step = 3600_000;
    for (let x = Math.ceil(windowStart / step) * step; x <= windowEnd; x += step * 2) out.push({ at: x, label: hhmm(x, p.tz) });
    return out;
  }, [windowStart, windowEnd, p.tz]);

  return (
    <section className="card relative overflow-hidden p-6 sm:p-8" aria-labelledby="monitor-title">
      <div className="pointer-events-none absolute inset-x-0 -top-24 h-48 bg-[radial-gradient(ellipse_at_center,rgba(250,100,54,.16),transparent_70%)]" aria-hidden="true" />
      <div className="relative grid gap-8 lg:grid-cols-[1fr_auto]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <Chip tone={state.tone}>{state.label}</Chip>
            {p.openKind === "work" && p.projectName ? <span className="text-sm text-muted">on {p.projectName}</span> : null}
            {p.openKind && p.openKind !== "work" ? <span className="text-sm text-muted tabular">for {hm(sinceOpen)}</span> : null}
          </div>
          <h2 id="monitor-title" className="mt-4 text-sm text-muted">
            Total working time today
          </h2>
          <p className="mt-1 -ml-1 text-[60px] leading-none font-semibold tracking-[-0.05em] text-fg tabular sm:text-[84px]" aria-live="off">
            {clock(now === null ? p.baseWorkSeconds : liveWork)}
          </p>
          <p className="mt-4 text-[13px] text-muted">
            {p.firstIn ? <>Clocked in at {hhmm(p.firstIn, p.tz)}</> : p.shift ? <>Shift {p.shift.name} · {p.shift.start}–{p.shift.end}</> : "No shift scheduled today"}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3 text-sm">
            {p.device ? (
              <span className="inline-flex items-center gap-2 text-muted">
                <Laptop className="size-4" aria-hidden="true" />
                <span>
                  <span className="text-fg">{p.device.name}</span>
                  {p.device.status === "pending" ? " · waiting for your admin to approve it" : p.device.lastSeen ? ` · last update ${ago(p.device.lastSeen, t)}` : " · connected"}
                </span>
              </span>
            ) : null}
            {!p.openKind ? (
              p.device ? (
                <span className="text-fg">Open DreamPulse on your computer to clock in.</span>
              ) : (
                <>
                  <span className="text-fg">You clock in from the desktop app.</span>
                  <Button asChild size="sm">
                    <Link href="/me/download">
                      <MonitorDown /> Get the desktop app
                    </Link>
                  </Button>
                </>
              )
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-6 lg:flex-col lg:items-center lg:justify-center lg:pr-4">
          <Ring value={progress} size={168} stroke={14} label={`Shift goal ${progress}%`}>
            <span className="text-[34px] leading-none font-semibold tracking-tight text-fg">{progress}%</span>
            <span className="mt-1 text-xs text-muted">of goal</span>
          </Ring>
          <div className="text-sm lg:text-center">
            <p className="text-fg tabular">
              {hm(liveWork)} of {hm(p.goalSeconds)}
            </p>
            <p className="mt-1 text-muted">
              {p.goalSeconds === 0
                ? "No goal today"
                : goal.leftSeconds <= 0
                  ? "Goal reached"
                  : goal.finishAt
                    ? `${hm(goal.leftSeconds)} left · on pace for ${hhmm(goal.finishAt, p.tz)}`
                    : `${hm(goal.leftSeconds)} left`}
            </p>
          </div>
        </div>
      </div>

      <div className="relative mt-8 border-t border-border pt-6">
        {now ? (
          <Pulse
            segments={segments}
            windowStart={windowStart}
            windowEnd={windowEnd}
            now={now}
            height={92}
            showAxis
            axisLabels={axis}
            goalAt={goal.finishAt ? goal.finishAt.getTime() : null}
            goalLabel="Goal"
            label="Today’s activity: beats while working, flat on breaks, dotted when idle"
          />
        ) : (
          <div className="h-[92px]" />
        )}
      </div>
    </section>
  );
}
