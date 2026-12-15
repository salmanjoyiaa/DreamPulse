import { useEffect, useMemo, useState } from "react";
import { Camera, CircleStop, Coffee, Eye, Lock, LogOut, Pause, Play, RefreshCw, Search, WifiOff } from "lucide-react";
import { NEVER_COLLECTED, SKIP_REASON_LABEL } from "@dreampulse/config";
import { buildSegments, clock, hm, idleProgress, minSec, percent } from "@dreampulse/core";
import { Button, Chip, Dialog, DialogContent, Kbd, Logo, Pulse, Ring, cn, type ChipTone } from "@dreampulse/ui";
import { useTracker } from "../app";
import { APP_VERSION } from "../lib/native";
import {
  clockIn,
  clockOut,
  currentProject,
  dismissNotice,
  pause,
  projectRunSeconds,
  resume,
  signOut,
  statusOf,
  switchProject,
  takeBreak,
  totals,
  tracker,
  type Status,
} from "../lib/tracker";

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

const STATUS: Record<Status, { label: string; tone: ChipTone }> = {
  working: { label: "Working", tone: "success" },
  on_break: { label: "On a break", tone: "warning" },
  auto_break: { label: "Automatic break", tone: "violet" },
  paused: { label: "Paused", tone: "neutral" },
  clocked_out: { label: "Not clocked in", tone: "neutral" },
};

export function TrackerView() {
  const s = useTracker();
  const now = useNow();
  const status = statusOf(s.entries);
  const project = currentProject(s.entries);
  const t = useMemo(() => totals(s.entries, now), [s.entries, now]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [collectedOpen, setCollectedOpen] = useState(false);
  const active = status === "clocked_out" ? (selected ?? s.projects[0]?.id ?? null) : project;
  const projectName = s.projects.find((p) => p.id === active)?.name ?? "No project";
  const firstName = s.user?.name.split(" ")[0] ?? "";
  const lastInitial = s.user?.name.split(" ")[1]?.[0];

  // P pauses or resumes, B takes a break or ends it. Ignored while typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest("input, textarea")) return;
      const k = e.key.toLowerCase();
      const st = statusOf(tracker.get().entries); // latest state, without re-subscribing
      if (k === "p") {
        if (st === "working") void pause();
        else if (st === "paused" || st === "auto_break" || st === "on_break") void resume();
      } else if (k === "b") {
        if (st === "working") void takeBreak();
        else if (st === "on_break" || st === "auto_break") void resume();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const goal = s.shift?.goalSeconds ?? 8 * 3600;
  const dayStart = s.shift ? Math.min(s.shift.startAt - 3600_000, t.clockedInAt ?? Infinity) : (t.clockedInAt ?? now) - 3600_000;
  const dayEnd = Math.max(s.shift ? s.shift.endAt + 3600_000 : dayStart + 10 * 3600_000, now + 1800_000);
  const segments = buildSegments(s.entries.map((e) => ({ kind: e.kind, start: e.start, end: e.end })), dayStart, dayEnd, now);
  const remaining = Math.max(0, goal - t.work);
  const goalAt = status === "working" && remaining > 0 ? now + remaining * 1000 : null;
  const axis = Array.from({ length: 12 }, (_, i) => {
    const h = new Date(dayStart);
    h.setMinutes(0, 0, 0);
    const at = h.getTime() + (i + 1) * 3600_000;
    return { at, label: new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }) };
  }).filter((a) => a.at < dayEnd);

  const policy = s.policy;
  const warning = policy?.idle_warning_seconds ?? 240;
  const autoBreak = policy?.auto_break_seconds ?? 300;
  const filtered = s.projects.filter((p) => !query || `${p.name} ${p.code}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="page-glow flex h-full flex-col">
      <header className="glass relative flex h-12 shrink-0 items-center justify-between gap-3 border-b border-border px-4">
        <span className="truncate text-[13px] text-muted max-[900px]:hidden">{s.company?.company_name}</span>
        <Logo size={24} className="min-[901px]:absolute min-[901px]:left-1/2 min-[901px]:-translate-x-1/2" />
        <div className="flex items-center gap-1.5">
        {status === "clocked_out" ? (
          <Chip tone="neutral">Not tracking</Chip>
        ) : (
          <Chip tone="success">
            Tracking <span className="max-[900px]:hidden">is visible · {firstName}
            {lastInitial ? ` ${lastInitial}.` : ""}</span>
          </Chip>
        )}
          <Button variant="ghost" size="icon-sm" className="min-[901px]:hidden" aria-label="What is collected" onClick={() => setCollectedOpen(true)}>
            <Eye />
          </Button>
          <Button variant="ghost" size="icon-sm" className="min-[901px]:hidden" aria-label="Sign out" onClick={() => void signOut()}>
            <LogOut />
          </Button>
        </div>
      </header>

      {s.notice ? (
        <div role="status" className="flex items-center justify-between gap-3 border-b border-warning/30 bg-warning/10 px-4 py-2 text-sm text-warning">
          {s.notice}
          <button type="button" className="text-xs underline" onClick={dismissNotice}>
            Dismiss
          </button>
        </div>
      ) : null}

      <div className="grid min-h-0 flex-1 grid-cols-1 min-[901px]:grid-cols-[256px_1fr_280px]">
        {/* Projects */}
        <aside className="flex min-h-0 flex-col border-r border-border bg-white/[.012] p-3.5 max-[900px]:hidden" aria-label="Projects">
          <label className="relative block">
            <span className="sr-only">Find a project</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" aria-hidden="true" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a project" className="h-9 w-full rounded-[10px] border border-border-strong bg-white/[.035] pr-3 pl-9 text-[13px] text-fg outline-none placeholder:text-faint focus-visible:border-primary/70" />
          </label>
          <p className="mt-5 mb-2 px-2 text-xs text-muted">Assigned to you</p>
          <ul className="-mx-1 min-h-0 flex-1 space-y-1 overflow-y-auto px-1">
            {filtered.map((p) => {
              const running = status === "working" && project === p.id;
              const isActive = p.id === active;
              const secs = t.byProject.get(p.id) ?? 0;
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => (status === "clocked_out" ? setSelected(p.id) : status === "working" && project === p.id ? undefined : void switchProject(p.id))}
                    className={cn("flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/70", isActive ? "bg-white/[.075] shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]" : "hover:bg-white/[.04]")}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] font-medium text-fg">{p.name}</span>
                      {running ? <span className="block text-xs text-success">Running</span> : isActive && status !== "clocked_out" ? <span className="block text-xs text-muted">Paused</span> : null}
                    </span>
                    <span className={cn("tabular shrink-0 text-[13px]", running ? "text-fg" : "text-muted")}>{secs ? clock(secs) : "—"}</span>
                  </button>
                </li>
              );
            })}
            {!s.projects.length ? <li className="px-3 py-3 text-sm text-muted">No projects yet. Time is still recorded as unlogged.</li> : null}
          </ul>
          <p className="mt-3 flex items-start gap-2 border-t border-border px-2 pt-4 text-sm text-muted">
            <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> Only projects an admin assigned
          </p>
        </aside>

        {/* Timer */}
        <main className="relative flex min-h-0 flex-col items-center overflow-y-auto px-5 pt-8 pb-5 min-[901px]:px-8" id="main">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(60%_70%_at_50%_0%,rgba(250,100,54,.14),transparent_70%)]" aria-hidden="true" />
          <Chip tone={STATUS[status].tone}>{STATUS[status].label}</Chip>
          <p className="mt-3 text-sm text-muted">Total working time today</p>
          <p className="tabular mt-1 text-[clamp(60px,8vw,96px)] leading-none font-semibold tracking-[-0.05em] text-fg" role="timer" aria-live="off" aria-label={`Worked ${hm(t.work)} today`}>
            {clock(t.work)}
          </p>
          <div className="card mt-6 flex items-stretch px-5 py-3.5">
            <div className="min-w-0 pr-5">
              <p className="text-xs text-muted">Project</p>
              <p className="mt-1 max-w-[220px] truncate text-[15px] text-fg max-[900px]:hidden">{projectName}</p>
              {/* Small window: the project list is hidden, so pick the project here. */}
              <select
                aria-label="Project"
                value={active ?? ""}
                disabled={!s.projects.length}
                onChange={(e) => (status === "clocked_out" ? setSelected(e.target.value) : void switchProject(e.target.value))}
                className="mt-1 w-full max-w-[170px] truncate rounded-md bg-transparent text-[15px] text-fg outline-none focus-visible:ring-2 focus-visible:ring-primary/70 min-[901px]:hidden"
              >
                {active ? null : <option value="">No project</option>}
                {s.projects.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[#17171a]">
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="border-l border-border pl-5">
              <p className="text-xs text-muted">Project timer</p>
              <p className="tabular mt-0.5 text-2xl font-semibold tracking-tight text-fg">{clock(projectRunSeconds(s.entries, active, now))}</p>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            {status === "clocked_out" ? (
              <Button size="lg" className="min-w-44" onClick={() => void clockIn(active)}>
                <Play /> Clock in
              </Button>
            ) : status === "working" ? (
              <>
                <Button size="lg" className="min-w-36" onClick={() => void pause()} aria-keyshortcuts="P">
                  <Pause /> Pause <Kbd onPrimary>P</Kbd>
                </Button>
                <Button size="lg" variant="secondary" onClick={() => void takeBreak()} aria-keyshortcuts="B">
                  <Coffee /> Take a break <Kbd>B</Kbd>
                </Button>
              </>
            ) : (
              <Button size="lg" className="min-w-36" onClick={() => void resume()} aria-keyshortcuts={status === "paused" ? "P" : "B"}>
                <Play /> Resume <Kbd onPrimary>{status === "paused" ? "P" : "B"}</Kbd>
              </Button>
            )}
            {status !== "clocked_out" ? (
              <Button size="lg" variant="danger" onClick={() => void clockOut()}>
                <CircleStop /> Clock out
              </Button>
            ) : null}
          </div>

          <div className="mt-8 mb-auto w-full max-w-[760px] pb-6">
            <Pulse segments={segments} windowStart={dayStart} windowEnd={dayEnd} now={now} height={78} width={760} showAxis axisLabels={axis} goalAt={goalAt} goalLabel="Goal" label="Your day so far" />
          </div>

          <section className="card w-full max-w-[760px] p-4" aria-label="Automatic break">
            <div className="flex items-center justify-between gap-3">
              <p className="flex items-center gap-2.5 text-[15px] font-medium text-fg">
                Automatic break
                <Chip tone={status !== "working" ? "neutral" : s.idle.state === "warning" ? "warning" : "neutral"}>{status !== "working" ? "Off" : s.idle.state === "warning" ? "Starting soon" : "Armed"}</Chip>
              </p>
              <p className="text-sm text-muted">{status === "working" ? `Last interaction ${s.idle.seconds < 60 ? `${s.idle.seconds} s` : minSec(s.idle.seconds)} ago` : "Not running while you are not working"}</p>
            </div>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-track" aria-hidden="true">
              <div className={cn("h-full rounded-full transition-[width] duration-700", s.idle.state === "warning" ? "bg-warning" : "bg-[image:var(--dp-gradient-button)]")} style={{ width: `${status === "working" ? Math.max(2, idleProgress(s.idle.seconds, { warningSeconds: warning, autoBreakSeconds: autoBreak, autoResume: true }) * 100) : 0}%` }} />
            </div>
            <div className="mt-3 flex justify-between text-sm text-muted">
              <span>{s.idle.state === "warning" && status === "working" ? <span className="text-warning" role="alert">No input for a while. A break starts in {minSec(Math.max(0, autoBreak - s.idle.seconds))}</span> : `Warning at ${Math.round(warning / 60)} min`}</span>
              <span>
                Breaks at {Math.round(autoBreak / 60)} min{(policy?.auto_resume ?? true) ? " · resumes when you return" : ""}
              </span>
            </div>
          </section>
        </main>

        {/* Day summary */}
        <aside className="flex min-h-0 flex-col overflow-y-auto border-l border-border bg-white/[.012] p-5 max-[900px]:hidden" aria-label="Today">
          <p className="text-sm text-muted">{s.shift ? `Shift goal · ${s.shift.name}` : "Daily goal"}</p>
          <div className="mt-4 flex items-center gap-5">
            <Ring value={percent(t.work, goal)} size={112} stroke={10} label={`${percent(t.work, goal)}% of today's goal`}>
              <span className="text-xl font-semibold text-fg">{percent(t.work, goal)}%</span>
            </Ring>
            <div>
              <p className="text-2xl font-semibold text-fg">{hm(t.work)}</p>
              <p className="text-sm text-muted">of {hm(goal)}</p>
            </div>
          </div>
          <dl className="mt-6 divide-y divide-border border-t border-border text-[13.5px]">
            {[
              ["Logged", hm(t.logged)],
              ["Unlogged", hm(t.unlogged)],
              ["Breaks", hm(t.breaks, { short: true })],
              ["Clocked in", t.clockedInAt ? new Date(t.clockedInAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }) : "—"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between py-3">
                <dt className="text-muted">{k}</dt>
                <dd className="tabular font-medium text-fg">{v}</dd>
              </div>
            ))}
          </dl>
          <CaptureCard now={now} />
          <Button variant="ghost" size="sm" className="mt-4 self-start" onClick={() => setCollectedOpen(true)}>
            <Eye /> What is collected
          </Button>
          <div className="mt-auto pt-6">
            <Button variant="ghost" size="sm" onClick={() => void signOut()}>
              <LogOut /> Sign out
            </Button>
          </div>
        </aside>
      </div>

      <StatusBar now={now} />

      <Dialog open={collectedOpen} onOpenChange={setCollectedOpen}>
        <DialogContent title="What DreamPulse collects" description={policy ? `${s.company?.company_name} · policy version ${policy.version}` : undefined}>
          <ul className="list-disc space-y-2 pl-5 text-sm text-fg">
            <li>Clock-in, breaks and project time, only while you are clocked in.</li>
            <li>Keyboard or mouse activity per minute: yes or no, never what you typed.</li>
            {policy?.track_apps ? <li>Names of the apps you use. Window titles stay on this computer.</li> : null}
            {policy?.screenshots_enabled ? <li>A screen capture every {policy.capture_interval_minutes} minutes while you work. You can see each one, and ask for any to be deleted.</li> : <li>No screen captures.</li>}
          </ul>
          <p className="mt-5 text-sm font-medium text-fg">Never collected</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
            {NEVER_COLLECTED.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CaptureCard({ now }: { now: number }) {
  const s = useTracker();
  const p = s.policy;
  if (!p?.screenshots_enabled) {
    return (
      <div className="card mt-6 p-4">
        <p className="flex items-center gap-2 text-[15px] font-medium text-fg">
          <Camera className="size-4 text-muted" aria-hidden="true" /> Capture off
        </p>
        <p className="mt-2 text-sm text-muted">Your company does not take screen captures.</p>
      </div>
    );
  }
  const pending = s.device?.status !== "active";
  const status = statusOf(s.entries);
  const next = s.capture.nextAt && status === "working" ? Math.max(0, Math.round((s.capture.nextAt - now) / 1000)) : null;
  return (
    <div className="card mt-6 p-4">
      <p className="flex items-center gap-2 text-[15px] font-medium text-fg">
        <span className={cn("size-2.5 rounded-full", pending || status !== "working" ? "bg-faint" : "bg-warning")} aria-hidden="true" />
        {pending ? "Capture waiting" : status === "working" ? "Capture on" : "Capture paused"}
      </p>
      <p className="mt-2 text-sm text-muted">
        {pending
          ? "Your admin has not approved this computer yet. Nothing is captured until they do."
          : `${p.work_window_only ? "Inside your shift only" : "While you work"}${next !== null ? ` · next in ${minSec(next)}` : ""}. Deleted after ${p.retention_days} days.`}
      </p>
      {s.capture.lastSkip ? <p className="mt-2 text-xs text-faint">{SKIP_REASON_LABEL[s.capture.lastSkip]}</p> : null}
    </div>
  );
}

function StatusBar({ now }: { now: number }) {
  const s = useTracker();
  const sync = s.sync;
  const ago = sync.lastOk ? Math.max(0, Math.round((now - sync.lastOk) / 1000)) : null;
  return (
    <footer className="glass flex h-9 shrink-0 items-center justify-between border-t border-border px-4 text-xs text-muted" aria-label="Sync status">
      <div className="flex items-center gap-6">
        {!sync.online ? (
          <span className="flex items-center gap-1.5 text-warning">
            <WifiOff className="size-4" aria-hidden="true" /> Offline · time is saved on this computer
          </span>
        ) : (
          <span className="flex items-center gap-1.5 text-success">
            <RefreshCw className="size-4" aria-hidden="true" /> {ago === null ? "Connecting" : `Synced ${ago < 60 ? `${ago} s` : hm(ago, { short: true })} ago`}
          </span>
        )}
        <span className="max-[900px]:hidden">{sync.depth ? `${sync.depth} waiting to sync` : "Offline queue empty"}</span>
        {sync.problem ? <span className="text-danger">{sync.problem}</span> : null}
      </div>
      <div className="flex items-center gap-5 max-[900px]:hidden">
        <span className="tabular">{new Date(now).toLocaleDateString([], { weekday: "long", day: "numeric", month: "short" })} · {new Date(now).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false })}</span>
        <span>v{APP_VERSION}</span>
      </div>
    </footer>
  );
}
