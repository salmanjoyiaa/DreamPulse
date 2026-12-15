"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Coffee, LogOut, Pause, Play, Power } from "lucide-react";
import { buildSegments, clock, hm, hhmm, pace, type Entry } from "@dreampulse/core";
import { Button, Chip, ConfirmDialog, Pulse, Ring, Select, toast } from "@dreampulse/ui";
import { clockIn, clockOut, pauseTracking, resumeWork, startBreak } from "@/lib/actions/time";
import type { ActionResult } from "@/lib/actions";
import { useNow } from "@/lib/use-now";

export type TrackerProps = {
  companyId: string;
  tz: string;
  entries: Entry[];
  openKind: "work" | "break" | "auto_break" | "idle" | null;
  openProjectId: string | null;
  openStartedAt: number | null;
  baseWorkSeconds: number; // work seconds today excluding the open entry
  goalSeconds: number;
  shift: { name: string; start: string; end: string; startAt: number; endAt: number } | null;
  projects: { id: string; name: string; code: string }[];
  firstIn: number | null;
  /** Server time when the page rendered; the clock starts here until the client ticks. */
  renderedAt: number;
};

const STATE: Record<NonNullable<TrackerProps["openKind"]> | "off", { label: string; tone: "success" | "warning" | "violet" | "neutral" }> = {
  work: { label: "Working", tone: "success" },
  break: { label: "On break", tone: "warning" },
  auto_break: { label: "Auto-break", tone: "violet" },
  idle: { label: "Paused", tone: "violet" },
  off: { label: "Not clocked in", tone: "neutral" },
};

export function TrackerHero(p: TrackerProps) {
  const router = useRouter();
  const now = useNow();
  const [pending, start] = useTransition();
  const [project, setProject] = useState<string>(p.openProjectId ?? p.projects[0]?.id ?? "");
  const [confirmOut, setConfirmOut] = useState(false);

  const defaultProject = p.openProjectId ?? p.projects[0]?.id ?? "";
  const [lastDefault, setLastDefault] = useState(defaultProject);
  if (lastDefault !== defaultProject) {
    setLastDefault(defaultProject);
    setProject(defaultProject);
  }

  const t = now ?? p.renderedAt;
  const liveWork = p.baseWorkSeconds + (p.openKind === "work" && p.openStartedAt ? Math.max(0, Math.floor((t - p.openStartedAt) / 1000)) : 0);
  const sinceOpen = p.openStartedAt ? Math.max(0, Math.floor((t - p.openStartedAt) / 1000)) : 0;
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

  const run = (fn: () => Promise<ActionResult<null>>) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        if (res.message) toast.success(res.message);
        router.refresh();
      } else toast.error(res.error);
    });

  const projectName = p.projects.find((x) => x.id === (p.openProjectId ?? project))?.name;

  return (
    <section className="card relative overflow-hidden p-6 sm:p-8" aria-labelledby="tracker-title">
      <div className="pointer-events-none absolute inset-x-0 -top-24 h-48 bg-[radial-gradient(ellipse_at_center,rgba(250,100,54,.16),transparent_70%)]" aria-hidden="true" />
      <div className="relative grid gap-8 lg:grid-cols-[1fr_auto]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <Chip tone={state.tone}>{state.label}</Chip>
            {p.openKind === "work" && projectName ? <span className="text-sm text-muted">on {projectName}</span> : null}
            {p.openKind && p.openKind !== "work" ? <span className="text-sm text-muted tabular">for {hm(sinceOpen)}</span> : null}
          </div>
          <h2 id="tracker-title" className="sr-only">
            Time tracker
          </h2>
          <p className="mt-4 text-sm text-muted">Total working time today</p>
          <p className="mt-1 -ml-1 text-[60px] leading-none font-semibold tracking-[-0.05em] text-fg tabular sm:text-[84px]" aria-live="off">
            {now === null ? clock(p.baseWorkSeconds) : clock(liveWork)}
          </p>

          <div className="mt-6 flex flex-wrap items-end gap-3">
            {p.projects.length > 0 && p.openKind !== "break" && p.openKind !== "auto_break" ? (
              <div className="w-full sm:w-64">
                <label htmlFor="project" className="mb-1.5 block text-xs text-muted">
                  Project
                </label>
                <Select
                  id="project"
                  value={project}
                  onValueChange={(v) => {
                    setProject(v);
                    if (p.openKind === "work" && v !== p.openProjectId) run(() => resumeWork({ company: p.companyId, project: v }));
                  }}
                  options={p.projects.map((x) => ({ value: x.id, label: `${x.name}` }))}
                  disabled={pending}
                />
              </div>
            ) : null}

            {!p.openKind ? (
              <Button size="lg" onClick={() => run(() => clockIn({ company: p.companyId, project: project || null }))} loading={pending}>
                <Power className="size-4" /> Clock in
              </Button>
            ) : p.openKind === "work" ? (
              <>
                <Button size="lg" onClick={() => run(() => pauseTracking({ company: p.companyId }))} disabled={pending}>
                  <Pause className="size-4" /> Pause
                </Button>
                <Button size="lg" variant="secondary" onClick={() => run(() => startBreak({ company: p.companyId }))} disabled={pending}>
                  <Coffee className="size-4" /> Take a break
                </Button>
              </>
            ) : (
              <Button size="lg" onClick={() => run(() => resumeWork({ company: p.companyId, project: project || null }))} loading={pending}>
                <Play className="size-4" /> Resume
              </Button>
            )}
            {p.openKind ? (
              <Button size="lg" variant="danger" onClick={() => setConfirmOut(true)} disabled={pending}>
                <LogOut className="size-4" /> Clock out
              </Button>
            ) : null}
          </div>
          <p className="mt-4 text-[13px] text-muted">
            {p.firstIn ? <>Clocked in at {hhmm(p.firstIn, p.tz)}</> : p.shift ? <>Shift {p.shift.name} · {p.shift.start}–{p.shift.end}</> : "No shift scheduled today"}
            {p.projects.length === 0 ? " · No projects assigned: time is recorded as unassigned." : null}
          </p>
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

      <ConfirmDialog
        open={confirmOut}
        onOpenChange={setConfirmOut}
        title="Clock out for today?"
        description={`You worked ${hm(liveWork)} today. You can clock in again later.`}
        confirmLabel="Clock out"
        tone="danger"
        onConfirm={() => {
          setConfirmOut(false);
          run(() => clockOut({ company: p.companyId }));
        }}
      />
    </section>
  );
}
