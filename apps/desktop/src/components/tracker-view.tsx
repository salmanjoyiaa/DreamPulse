import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Cake, CircleStop, Coffee, Eye, Lock, LogOut, Pause, Play, RefreshCw, Search, WifiOff, X } from "lucide-react";
import { NEVER_COLLECTED } from "@dreampulse/config";
import { buildSegments, clock, hm, idleProgress, minSec, percent } from "@dreampulse/core";
import { Avatar, Button, Chip, Dialog, DialogContent, Kbd, Logo, Pulse, Ring, cn, type ChipTone } from "@dreampulse/ui";
import { LivePulse } from "./live-pulse";
import { useTracker } from "../app";
import { APP_VERSION } from "../lib/native";
import {
  clockIn,
  clockOut,
  currentProject,
  dismissBirthday,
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

/** Wide (maximised) layout from 900 px; below that the compact window. */
const WIDE = "(min-width: 900px)";
function useWide() {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(WIDE);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(WIDE).matches,
  );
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

  const wide = useWide();
  const collectedDialog = <CollectedDialog open={collectedOpen} onOpenChange={setCollectedOpen} />;
  if (!wide) {
    return (
      <Compact
        status={status}
        now={now}
        work={t.work}
        logged={t.logged}
        breaks={t.breaks}
        goal={goal}
        active={active}
        onPick={(id) => (status === "clocked_out" ? setSelected(id) : void switchProject(id))}
        onCollected={() => setCollectedOpen(true)}
      >
        {collectedDialog}
      </Compact>
    );
  }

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

      <BirthdayBanner />

      <div className="grid min-h-0 flex-1 grid-cols-1 min-[901px]:grid-cols-[256px_1fr_280px] min-[1500px]:grid-cols-[300px_1fr_340px]">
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
          <LivePulse status={status} height={56} className="mt-4 max-w-[560px]" />
          <div className="card mt-4 flex items-stretch px-5 py-3.5">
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

      {collectedDialog}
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

function CollectedDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const s = useTracker();
  const policy = s.policy;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="What DreamPulse collects" description={s.company?.company_name}>
        <ul className="list-disc space-y-2 pl-5 text-sm text-fg">
          <li>Clock-in, breaks and project time, only while you are clocked in.</li>
          <li>Keyboard or mouse activity per minute: yes or no, never what you typed.</li>
          {policy?.track_apps ? <li>Names of the apps you use. Window titles stay on this computer.</li> : null}
          {policy?.track_websites ? <li>The website domains you visit, never full addresses.</li> : null}
          {policy?.screenshots_enabled ? <li>Screenshots from clock-in to clock-out, every {policy.capture_interval_minutes} minutes, breaks included. You can see each one in your dashboard.</li> : <li>No screenshots.</li>}
        </ul>
        <p className="mt-5 text-sm font-medium text-fg">Never collected</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
          {NEVER_COLLECTED.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

function BirthdayBanner() {
  const s = useTracker();
  if (!s.birthday || !s.user) return null;
  return (
    <div role="status" className="dp-fade-up relative flex items-center gap-3 overflow-hidden border-b border-primary/25 bg-[linear-gradient(90deg,rgba(250,100,54,.16),rgba(250,172,54,.08))] px-4 py-2.5">
      <Cake className="size-5 shrink-0 text-primary" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-[13px] text-fg">
        <span className="font-semibold">Happy birthday, {s.user.name.split(" ")[0]}!</span>{" "}
        <span className="text-muted">
          Wishing you a wonderful year ahead{s.birthday.from ? ` — ${s.birthday.from}, ${s.company?.company_name}` : ` — ${s.company?.company_name}`}
        </span>
      </p>
      <button type="button" aria-label="Dismiss" onClick={dismissBirthday} className="grid size-7 place-items-center rounded-md text-muted hover:bg-white/5 hover:text-fg">
        <X className="size-4" />
      </button>
    </div>
  );
}

/** The small window: everything for the day in one column, like the homepage preview. */
function Compact({ status, now, work, logged, breaks, goal, active, onPick, onCollected, children }: {
  status: Status; now: number; work: number; logged: number; breaks: number; goal: number; active: string | null;
  onPick: (id: string) => void; onCollected: () => void; children: React.ReactNode;
}) {
  const s = useTracker();
  const name = s.user?.name ?? "";
  const pct = percent(work, goal);
  const autoBreak = s.policy?.auto_break_seconds ?? 300;
  const warning = s.idle.state === "warning" && status === "working";
  return (
    <div className="page-glow flex h-full flex-col">
      <header className="glass flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border px-3.5">
        <Logo size={22} />
        <div className="flex items-center gap-0.5">
          <Button variant="ghost" size="icon-sm" aria-label="What is collected" onClick={onCollected}>
            <Eye />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Sign out" onClick={() => void signOut()}>
            <LogOut />
          </Button>
        </div>
      </header>
      {s.notice ? (
        <div role="status" className="flex items-center justify-between gap-3 border-b border-warning/30 bg-warning/10 px-4 py-2 text-[13px] text-warning">
          {s.notice}
          <button type="button" className="text-xs underline" onClick={dismissNotice}>
            Dismiss
          </button>
        </div>
      ) : null}
      <BirthdayBanner />

      <main id="main" className="relative flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pt-4 pb-4">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(70%_70%_at_50%_0%,rgba(250,100,54,.16),transparent_70%)]" aria-hidden="true" />
        <div className="relative flex items-center gap-3">
          <Avatar name={name || "?"} size={38} presence={status === "working" ? "online" : status === "clocked_out" ? "offline" : "break"} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-medium text-fg">{name}</p>
            <p className="truncate text-[11.5px] text-muted">{s.company?.company_name}{s.shift ? ` · ${s.shift.name} ${s.shift.start}–${s.shift.end}` : ""}</p>
          </div>
          <Chip tone={STATUS[status].tone}>{STATUS[status].label}</Chip>
        </div>

        <div className="relative text-center">
          <p className="tabular text-[clamp(44px,15vw,64px)] leading-none font-semibold tracking-[-0.05em] text-fg" role="timer" aria-live="off" aria-label={`Worked ${hm(work)} today`}>
            {clock(work).slice(0, 5)}
            <span className="text-[0.5em] text-muted">{clock(work).slice(5)}</span>
          </p>
          <p className="mt-1.5 text-[12px] text-muted">worked today{goal ? ` · goal ${hm(goal)}` : ""}</p>
        </div>

        <LivePulse status={status} height={48} />

        <label className="block text-[11.5px] text-muted">
          Project
          <select
            value={active ?? ""}
            disabled={!s.projects.length}
            onChange={(e) => onPick(e.target.value)}
            className="mt-1 h-10 w-full truncate rounded-[10px] border border-border-strong bg-white/[.04] px-3 text-[14px] text-fg outline-none transition-colors hover:border-white/20 focus-visible:border-primary/70 disabled:opacity-60"
          >
            {active ? null : <option value="">{s.projects.length ? "No project" : "No projects assigned"}</option>}
            {s.projects.map((p) => (
              <option key={p.id} value={p.id} className="bg-[#17171a]">
                {p.name}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-2">
          {status === "clocked_out" ? (
            <Button size="lg" className="col-span-2" onClick={() => void clockIn(active)}>
              <Play /> Clock in
            </Button>
          ) : status === "working" ? (
            <>
              <Button size="lg" variant="secondary" onClick={() => void takeBreak()} aria-keyshortcuts="B">
                <Coffee /> Break
              </Button>
              <Button size="lg" variant="secondary" onClick={() => void pause()} aria-keyshortcuts="P">
                <Pause /> Pause
              </Button>
            </>
          ) : (
            <Button size="lg" className="col-span-2" onClick={() => void resume()}>
              <Play /> Resume work
            </Button>
          )}
          {status !== "clocked_out" ? (
            <Button size="lg" variant="danger" className="col-span-2" onClick={() => void clockOut()}>
              <CircleStop /> Clock out
            </Button>
          ) : null}
        </div>

        <dl className="grid grid-cols-3 gap-2">
          <div className="card flex flex-col items-center gap-1 px-2 py-3">
            <Ring value={pct} size={40} stroke={4} label={`${pct}% of today's goal`}>
              <span className="text-[10px] font-semibold text-fg">{pct}%</span>
            </Ring>
            <dt className="text-[11px] text-muted">Goal</dt>
          </div>
          <div className="card flex flex-col items-center justify-center gap-1 px-2 py-3">
            <dd className="tabular text-[17px] font-semibold text-fg">{hm(logged, { short: true })}</dd>
            <dt className="text-[11px] text-muted">On projects</dt>
          </div>
          <div className="card flex flex-col items-center justify-center gap-1 px-2 py-3">
            <dd className="tabular text-[17px] font-semibold text-fg">{hm(breaks, { short: true })}</dd>
            <dt className="text-[11px] text-muted">Breaks</dt>
          </div>
        </dl>

        {status === "working" ? (
          <div className={cn("rounded-[12px] border px-3.5 py-2.5 text-[12px] transition-colors", warning ? "border-warning/40 bg-warning/10 text-warning" : "border-border text-muted")} role={warning ? "alert" : undefined}>
            {warning ? `No input for a while. A break starts in ${minSec(Math.max(0, autoBreak - s.idle.seconds))}` : `Automatic break after ${Math.round(autoBreak / 60)} min without input`}
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-track" aria-hidden="true">
              <div className={cn("h-full rounded-full transition-[width] duration-700", warning ? "bg-warning" : "bg-[image:var(--dp-gradient-button)]")} style={{ width: `${Math.max(2, idleProgress(s.idle.seconds, { warningSeconds: s.policy?.idle_warning_seconds ?? 240, autoBreakSeconds: autoBreak, autoResume: true }) * 100)}%` }} />
            </div>
          </div>
        ) : null}
      </main>
      <StatusBar now={now} />
      {children}
    </div>
  );
}
