"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowRight, Check, Coffee, Download, LogOut, MousePointer2, Play, Siren } from "lucide-react";
import Link from "next/link";
import { Avatar, cn } from "@dreampulse/ui";
import { BrandIcon } from "@/components/brand-icon";

/**
 * Scroll-driven product tour. On large screens the stage on the right is pinned while the chapters on
 * the left scroll past; each chapter swaps in a live, clickable mock of that part of the product, and a
 * guide cursor demonstrates it until the visitor takes over. On small screens each chapter shows its
 * screen inline. Motion is skipped for people who prefer reduced motion.
 */

type Chapter = { id: string; eyebrow: string; title: string; body: string; points: string[]; href: string; cta: string };
const CHAPTERS: Chapter[] = [
  {
    id: "tracker",
    eyebrow: "Desktop app",
    title: "Sign in once. Clock in with one click.",
    body: "A light tracker for Windows, macOS and Linux. It remembers the session, starts with the computer, and keeps counting offline.",
    points: ["Breaks start after five idle minutes", "Project switcher in the tray", "Always-visible tracking indicator"],
    href: "/demo",
    cta: "See the tracker",
  },
  {
    id: "live",
    eyebrow: "Live board",
    title: "Who’s in, who’s on break, who’s missing.",
    body: "Every person’s photo and status in real time, with today’s pulse, the project they’re on and when their shift started.",
    points: ["Green, amber and red at a glance", "Late arrivals flagged against the shift", "Click anyone for their day"],
    href: "/demo",
    cta: "Book a live demo",
  },
  {
    id: "leave",
    eyebrow: "Leave & approvals",
    title: "Leave that follows the policy, with room for emergencies.",
    body: "Employees plan on a calendar that knows notice periods, balances and holidays. Emergencies go through with a reason; admins approve as paid or unpaid.",
    points: ["Policy checked before it’s sent", "Paid or unpaid, decided by an admin", "Every decision on the record"],
    href: "/what-we-collect",
    cta: "How approvals work",
  },
  {
    id: "reports",
    eyebrow: "Activity & reports",
    title: "Apps and sites by time, never by content.",
    body: "See which tools the day went into, by person or team. App names and domains only: no keystrokes, no page titles, no URLs.",
    points: ["Categorise work and non-work tools", "Payroll-ready CSV exports", "Per-employee leave records"],
    href: "/what-we-collect",
    cta: "What we collect",
  },
  {
    id: "console",
    eyebrow: "Platform console",
    title: "Run many companies from one accountable console.",
    body: "Quotations, provisioning, plans and features per company, capture-policy reviews and an append-only audit trail.",
    points: ["Create a company and its admin in one step", "Feature switches per company", "Every sensitive action audited"],
    href: "/security",
    cta: "Read about security",
  },
];

// ---------------------------------------------------------------- shared chrome

function Window({ kind, title, children, className }: { kind: "desktop" | "browser"; title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex h-full flex-col overflow-hidden rounded-[18px] border border-white/10 bg-[#101012] shadow-[0_50px_120px_-40px_rgba(0,0,0,.9),0_0_0_1px_rgba(255,255,255,.03)]", className)}>
      <div className="flex h-10 shrink-0 items-center gap-3 border-b border-white/[.06] bg-[#17171a] px-4">
        <span className="flex gap-1.5" aria-hidden="true">
          <span className="size-2.5 rounded-full bg-[#ff5f57]" />
          <span className="size-2.5 rounded-full bg-[#febc2e]" />
          <span className="size-2.5 rounded-full bg-[#28c840]" />
        </span>
        {kind === "browser" ? (
          <span className="mx-auto flex h-6 w-full max-w-[320px] items-center justify-center rounded-md bg-white/[.05] text-[11px] text-muted">{title}</span>
        ) : (
          <span className="mx-auto text-[11px] font-medium text-muted">{title}</span>
        )}
        <span className="w-10" aria-hidden="true" />
      </div>
      <div className="relative min-h-0 flex-1">{children}</div>
    </div>
  );
}

const PEOPLE = [
  { n: "Amara Okafor", s: "working", p: "Guest messaging", d: "Guest Experience" },
  { n: "Lucas Moreau", s: "working", p: "Owner reports", d: "Revenue" },
  { n: "Priya Raman", s: "break", p: "Housekeeping QA", d: "Operations" },
  { n: "Diego Alvarez", s: "working", p: "Channel sync", d: "Revenue" },
  { n: "Hana Sato", s: "missing", p: "", d: "Guest Experience" },
  { n: "Tom Becker", s: "idle", p: "Maintenance", d: "Operations" },
  { n: "Sofia Rossi", s: "working", p: "Check-in calls", d: "Guest Experience" },
  { n: "Omar Haddad", s: "leave", p: "", d: "Finance" },
  { n: "Nina Petrova", s: "working", p: "Payroll", d: "Finance" },
] as const;
const TONE: Record<string, { label: string; ring: string; chip: string }> = {
  working: { label: "Working", ring: "ring-success", chip: "bg-success/15 text-success" },
  break: { label: "On break", ring: "ring-accent", chip: "bg-accent/15 text-accent" },
  idle: { label: "Idle", ring: "ring-violet", chip: "bg-violet/15 text-violet" },
  missing: { label: "Not in yet", ring: "ring-danger", chip: "bg-danger/15 text-danger" },
  leave: { label: "On leave", ring: "ring-[#E8527A]/60", chip: "bg-[#E8527A]/15 text-[#ff8fae]" },
};

// A pulse line: random-looking but stable activity segments.
function PulseLine({ seed, live = true }: { seed: number; live?: boolean }) {
  const bars = Array.from({ length: 48 }, (_, i) => {
    const v = Math.abs(Math.sin(seed * 9.1 + i * 0.7) + Math.sin(seed + i * 0.23));
    return i > 40 && !live ? 0 : v;
  });
  return (
    <span className="flex h-5 items-end gap-[2px]" aria-hidden="true">
      {bars.map((v, i) => (
        <span key={i} className={cn("w-[3px] rounded-full", v < 0.25 ? "bg-white/10" : v < 0.6 ? "bg-accent/70" : "bg-primary")} style={{ height: `${20 + v * 40}%` }} />
      ))}
    </span>
  );
}

// ---------------------------------------------------------------- screens

function TrackerScreen() {
  const [state, setState] = useState<"off" | "on" | "break">("on");
  const [secs, setSecs] = useState(4 * 3600 + 17 * 60 + 32);
  const [project, setProject] = useState("Guest messaging");
  useEffect(() => {
    if (state !== "on") return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [state]);
  const hh = String(Math.floor(secs / 3600)).padStart(2, "0");
  const mm = String(Math.floor((secs % 3600) / 60)).padStart(2, "0");
  const ss = String(secs % 60).padStart(2, "0");
  return (
    <div className="grid h-full place-items-center bg-[radial-gradient(ellipse_at_50%_0%,rgba(250,100,54,.18),transparent_60%)] p-6">
      <Window kind="desktop" title="DreamPulse" className="h-auto w-full max-w-[360px]">
        <div className="space-y-5 p-5">
          <div className="flex items-center gap-3">
            <Avatar name="Amara Okafor" size={36} presence={state === "on" ? "online" : state === "break" ? "break" : "offline"} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-fg">Amara Okafor</p>
              <p className="text-[11px] text-muted">Dream Stays · Guest Experience</p>
            </div>
            <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-medium", state === "on" ? "bg-success/15 text-success" : state === "break" ? "bg-accent/15 text-accent" : "bg-white/5 text-muted")}>
              {state === "on" ? "Tracking" : state === "break" ? "On break" : "Clocked out"}
            </span>
          </div>
          <div className="text-center">
            <p data-cursor="timer" className="display text-5xl text-fg tabular">
              {hh}:{mm}
              <span className="text-2xl text-muted">:{ss}</span>
            </p>
            <p className="mt-1 text-xs text-muted">worked today · shift 09:00–17:30</p>
          </div>
          <PulseLine seed={2} live={state === "on"} />
          <label className="block text-[11px] text-muted">
            Project
            <select data-cursor="project" value={project} onChange={(e) => setProject(e.target.value)} className="mt-1 h-9 w-full rounded-lg border border-white/10 bg-white/[.04] px-2.5 text-sm text-fg outline-none focus:border-primary">
              {["Guest messaging", "Check-in calls", "Owner reports"].map((p) => (
                <option key={p} className="bg-[#17171a]">{p}</option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            {state === "off" ? (
              <button data-cursor="primary" onClick={() => setState("on")} className="col-span-2 flex h-10 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-medium text-bg transition hover:brightness-110">
                <Play className="size-4" /> Clock in
              </button>
            ) : (
              <>
                <button data-cursor="primary" onClick={() => setState(state === "break" ? "on" : "break")} className="flex h-10 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[.05] text-sm text-fg transition hover:bg-white/[.09]">
                  {state === "break" ? <Play className="size-4" /> : <Coffee className="size-4" />} {state === "break" ? "Resume" : "Break"}
                </button>
                <button data-cursor="secondary" onClick={() => setState("off")} className="flex h-10 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[.05] text-sm text-fg transition hover:bg-white/[.09]">
                  <LogOut className="size-4" /> Clock out
                </button>
              </>
            )}
          </div>
          <p className="flex items-center justify-center gap-1.5 text-[10px] text-muted">
            <span className="size-1.5 rounded-full bg-success" /> Signed in · starts with your computer
          </p>
        </div>
      </Window>
    </div>
  );
}

function LiveScreen() {
  const [filter, setFilter] = useState<"all" | "working" | "break" | "missing">("all");
  const rows = PEOPLE.filter((p) => filter === "all" || p.s === filter || (filter === "break" && p.s === "idle"));
  const count = (s: string) => PEOPLE.filter((p) => p.s === s).length;
  return (
    <Window kind="browser" title="app.dreampulse.io/app/live">
      <div className="flex h-full flex-col p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="display text-lg text-fg">Live board</p>
            <p className="text-[11px] text-muted">
              <span className="mr-1 inline-block size-1.5 animate-pulse rounded-full bg-success align-middle" />
              Live · {count("working")} working of {PEOPLE.length}
            </p>
          </div>
          <div className="flex gap-1 rounded-lg bg-white/[.04] p-1 text-[11px]">
            {(["all", "working", "break", "missing"] as const).map((f) => (
              <button key={f} data-cursor={`filter-${f}`} onClick={() => setFilter(f)} className={cn("rounded-md px-2.5 py-1 capitalize transition", filter === f ? "bg-white/10 text-fg" : "text-muted hover:text-fg")}>
                {f === "missing" ? "Not in" : f}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4 flex -space-x-2">
          {PEOPLE.map((p) => (
            <span key={p.n} className={cn("rounded-full p-[2px] ring-2", TONE[p.s]!.ring, p.s === "leave" && "grayscale")} title={`${p.n} · ${TONE[p.s]!.label}`}>
              <Avatar name={p.n} size={30} />
            </span>
          ))}
        </div>
        <ul className="mt-4 min-h-0 flex-1 space-y-1.5 overflow-hidden">
          {rows.map((p, i) => (
            <li key={p.n} data-cursor={i === 0 ? "row" : undefined} className="grid grid-cols-[minmax(0,1.2fr)_auto_minmax(0,1fr)] items-center gap-3 rounded-xl border border-transparent px-2.5 py-2 transition hover:border-white/10 hover:bg-white/[.03]">
              <span className="flex min-w-0 items-center gap-2.5">
                <Avatar name={p.n} size={28} presence={p.s === "working" ? "online" : p.s === "break" ? "break" : p.s === "idle" ? "away" : "offline"} />
                <span className="min-w-0">
                  <span className="block truncate text-[13px] text-fg">{p.n}</span>
                  <span className="block truncate text-[10px] text-muted">{p.p || p.d}</span>
                </span>
              </span>
              <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-medium", TONE[p.s]!.chip)}>{TONE[p.s]!.label}</span>
              <PulseLine seed={i + 3} live={p.s === "working"} />
            </li>
          ))}
        </ul>
      </div>
    </Window>
  );
}

function LeaveScreen() {
  const [decision, setDecision] = useState<null | "paid" | "unpaid">(null);
  const days = Array.from({ length: 35 }, (_, i) => i - 2);
  return (
    <Window kind="browser" title="app.dreampulse.io/app/approvals">
      <div className="grid h-full grid-cols-[1fr_1.1fr] gap-4 p-5">
        <div>
          <p className="display text-lg text-fg">March</p>
          <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[10px]">
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
              <span key={i} className="pb-1 text-muted">{d}</span>
            ))}
            {days.map((d, i) => {
              const inMonth = d >= 1 && d <= 31;
              const weekend = i % 7 >= 5;
              const picked = d >= 12 && d <= 14;
              const notice = d >= 3 && d <= 9;
              return (
                <span
                  key={i}
                  className={cn(
                    "grid aspect-square place-items-center rounded-md tabular",
                    !inMonth && "opacity-0",
                    weekend && "text-muted",
                    notice && !picked && "bg-accent/10 text-accent",
                    picked && "bg-primary/25 text-fg ring-1 ring-primary",
                    d === 17 && "text-violet",
                  )}
                >
                  {inMonth ? d : ""}
                </span>
              );
            })}
          </div>
          <ul className="mt-3 space-y-1 text-[10px] text-muted">
            <li className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-accent/30" /> Inside 7-day notice</li>
            <li className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-primary/50" /> Requested</li>
            <li className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-violet/50" /> Company holiday</li>
          </ul>
        </div>
        <div className="flex flex-col rounded-2xl border border-danger/30 bg-danger/[.05] p-4">
          <div className="flex items-center gap-2.5">
            <Avatar name="Priya Raman" size={34} />
            <div className="min-w-0">
              <p className="truncate text-[13px] text-fg">Priya Raman</p>
              <p className="text-[10px] text-muted">Annual leave · 3 working days</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-danger/15 px-2 py-0.5 text-[10px] text-[#ff8fae]"><Siren className="size-3" /> Emergency</span>
            <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] text-accent">Short notice</span>
          </div>
          <p className="mt-3 rounded-lg border-l-2 border-danger bg-black/20 px-2.5 py-2 text-[11px] text-fg">“Family medical emergency, I need to travel tonight.”</p>
          <p className="mt-2 text-[10px] text-muted">Balance after: 9 of 20 days</p>
          <div className="mt-auto pt-4">
            {decision ? (
              <div className="flex items-center justify-between rounded-xl bg-success/10 px-3 py-2.5 text-[12px] text-success">
                <span className="flex items-center gap-1.5"><Check className="size-4" /> Approved as {decision}</span>
                <button data-cursor="undo" onClick={() => setDecision(null)} className="text-[10px] text-muted underline-offset-2 hover:underline">Undo</button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button data-cursor="paid" onClick={() => setDecision("paid")} className="h-9 rounded-xl bg-primary text-[12px] font-medium text-bg transition hover:brightness-110">Approve paid</button>
                <button data-cursor="unpaid" onClick={() => setDecision("unpaid")} className="h-9 rounded-xl border border-white/10 bg-white/[.05] text-[12px] text-fg transition hover:bg-white/[.09]">Approve unpaid</button>
              </div>
            )}
          </div>
        </div>
      </div>
    </Window>
  );
}

const APPS = [
  { n: "Google Chrome", h: 3.4, c: "work" }, { n: "Slack", h: 1.6, c: "work" }, { n: "Notion", h: 1.1, c: "work" }, { n: "Zoom", h: 0.8, c: "work" },
  { n: "Microsoft Excel", h: 0.7, c: "work" }, { n: "Spotify", h: 0.4, c: "neutral" },
];
const SITES = [
  { n: "mail.google.com", h: 1.9, c: "work" }, { n: "booking.com", h: 1.2, c: "work" }, { n: "airbnb.com", h: 0.9, c: "work" }, { n: "docs.google.com", h: 0.7, c: "work" },
  { n: "github.com", h: 0.5, c: "work" }, { n: "youtube.com", h: 0.3, c: "neutral" },
];

function ReportsScreen() {
  const [tab, setTab] = useState<"apps" | "sites">("apps");
  const [exported, setExported] = useState(false);
  const list = tab === "apps" ? APPS : SITES;
  const max = list[0]!.h;
  useEffect(() => {
    if (!exported) return;
    const t = setTimeout(() => setExported(false), 2200);
    return () => clearTimeout(t);
  }, [exported]);
  return (
    <Window kind="browser" title="app.dreampulse.io/app/activity">
      <div className="flex h-full flex-col p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex gap-1 rounded-lg bg-white/[.04] p-1 text-[11px]">
            {(["apps", "sites"] as const).map((t) => (
              <button key={t} data-cursor={`tab-${t}`} onClick={() => setTab(t)} className={cn("rounded-md px-3 py-1 transition", tab === t ? "bg-white/10 text-fg" : "text-muted hover:text-fg")}>
                {t === "apps" ? "Applications" : "Websites"}
              </button>
            ))}
          </div>
          <button data-cursor="export" onClick={() => setExported(true)} className="flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[.05] px-3 text-[11px] text-fg transition hover:bg-white/[.09]">
            {exported ? <Check className="size-3.5 text-success" /> : <Download className="size-3.5" />} {exported ? "CSV ready" : "Export CSV"}
          </button>
        </div>
        <ul className="mt-5 space-y-3.5">
          {list.map((a) => (
            <li key={a.n} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5">
              <BrandIcon name={a.n} size={28} className="row-span-2" />
              <span className="truncate text-[13px] text-fg">{a.n}</span>
              <span className="text-[12px] text-muted tabular">{a.h.toFixed(1)} h</span>
              <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-white/[.05]">
                <span className={cn("block h-full rounded-full transition-[width] duration-700 ease-out", a.c === "work" ? "bg-[linear-gradient(90deg,#FA6436,#FAAC36)]" : "bg-violet/70")} style={{ width: `${(a.h / max) * 100}%` }} />
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-auto pt-4 text-[10px] text-muted">Names and domains only. Never keystrokes, page titles or full URLs.</p>
      </div>
    </Window>
  );
}

function ConsoleScreen() {
  const [created, setCreated] = useState(false);
  const mrr = [18, 21, 22, 26, 29, 31, 36, 41, 44, 49, 55, 61];
  const max = Math.max(...mrr);
  return (
    <Window kind="browser" title="app.dreampulse.io/platform">
      <div className="grid h-full grid-rows-[auto_1fr] gap-4 p-5">
        <div className="grid grid-cols-3 gap-3">
          {[
            ["MRR", "$61.4k"],
            ["Companies", "128"],
            ["Seats", "6,902"],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl border border-white/[.07] bg-white/[.03] p-3">
              <p className="text-[10px] text-muted">{k}</p>
              <p className="display mt-1 text-xl text-fg">{v}</p>
            </div>
          ))}
        </div>
        <div className="grid min-h-0 grid-cols-[1fr_1.15fr] gap-4">
          <div className="flex flex-col rounded-xl border border-white/[.07] bg-white/[.02] p-3">
            <p className="text-[11px] text-muted">Monthly revenue</p>
            <div className="mt-auto flex h-28 items-end gap-1.5">
              {mrr.map((v, i) => (
                <span key={i} className="flex-1 rounded-t-[4px] bg-[linear-gradient(180deg,#FA6436,rgba(250,100,54,.25))] transition-all hover:brightness-125" style={{ height: `${(v / max) * 100}%`, opacity: 0.45 + (i / mrr.length) * 0.55 }} />
              ))}
            </div>
          </div>
          <div className="flex flex-col rounded-xl border border-white/[.07] bg-white/[.02] p-3">
            <div className="flex items-center justify-between">
              <p className="text-[11px] text-muted">New quotation</p>
              <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] text-primary">New</span>
            </div>
            <p className="display mt-2 text-base text-fg">Harbour Hotels Group</p>
            <p className="text-[10px] text-muted">🇦🇪 United Arab Emirates · 240 employees · Pro, annual</p>
            <p className="mt-2 text-[10px] text-muted">List $2,160/mo · quoted $1,850/mo</p>
            <div className="mt-auto pt-3">
              {created ? (
                <button data-cursor="reset" onClick={() => setCreated(false)} className="flex w-full items-center gap-1.5 rounded-lg bg-success/10 px-2.5 py-2 text-left text-[11px] text-success"><Check className="size-3.5" /> Company created · invite sent to admin</button>
              ) : (
                <button data-cursor="create" onClick={() => setCreated(true)} className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-primary text-[11px] font-medium text-bg transition hover:brightness-110">
                  Create company &amp; admin <ArrowRight className="size-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </Window>
  );
}

const SCREENS = [TrackerScreen, LiveScreen, LeaveScreen, ReportsScreen, ConsoleScreen];
// Guide-cursor targets per screen (data-cursor values), visited in order.
const TOUR: string[][] = [
  ["timer", "project", "primary", "primary"],
  ["filter-working", "filter-missing", "filter-all", "row"],
  ["paid", "undo", "unpaid", "undo"],
  ["tab-sites", "export", "tab-apps"],
  ["create", "reset"],
];

// ---------------------------------------------------------------- guide cursor

function GuideCursor({ stage, active, paused }: { stage: React.RefObject<HTMLDivElement | null>; active: number; paused: boolean }) {
  const [pos, setPos] = useState<{ x: number; y: number; click: number } | null>(null);
  useEffect(() => {
    if (paused || !stage.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let step = 0;
    let clicks = 0;
    const pending: ReturnType<typeof setTimeout>[] = [];
    const move = () => {
      const root = stage.current?.querySelector<HTMLElement>(`[data-screen="${active}"]`);
      const targets = TOUR[active] ?? [];
      const name = targets[step % targets.length];
      const el = name ? root?.querySelector<HTMLElement>(`[data-cursor="${name}"]`) : null;
      if (!root || !el || !stage.current) return;
      const s = stage.current.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      setPos({ x: r.left - s.left + r.width * 0.55, y: r.top - s.top + r.height * 0.6, click: clicks });
      // Click once the cursor has arrived (buttons only, never selects or text).
      const clickable = el.tagName === "BUTTON";
      if (clickable)
        pending.push(
          setTimeout(() => {
            el.click();
            clicks += 1;
            setPos((p) => (p ? { ...p, click: clicks } : p));
          }, 900),
        );
      step += 1;
    };
    const first = setTimeout(move, 500);
    const loop = setInterval(move, 2400);
    return () => {
      clearTimeout(first);
      clearInterval(loop);
      pending.forEach(clearTimeout);
    };
  }, [stage, active, paused]);
  if (!pos || paused) return null;
  return (
    <span aria-hidden="true" className="pointer-events-none absolute z-20 transition-[left,top] duration-[900ms] ease-[cubic-bezier(.65,0,.35,1)]" style={{ left: pos.x, top: pos.y }}>
      <span key={pos.click} className="absolute -top-3 -left-3 size-6 animate-[dp-ripple_.6s_ease-out] rounded-full border-2 border-white/70 opacity-0" />
      <MousePointer2 className="size-5 -translate-x-0.5 -translate-y-0.5 fill-white text-black drop-shadow-[0_4px_8px_rgba(0,0,0,.6)]" />
    </span>
  );
}

// ---------------------------------------------------------------- showcase

const WIDE = "(min-width: 1024px)";
const subscribeWide = (cb: () => void) => {
  const m = window.matchMedia(WIDE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
/** null on the server and during hydration: neither layout mounts its screens until the width is known. */
const useWide = () => useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE).matches, () => null);

export function Showcase() {
  const wide = useWide();
  const [active, setActive] = useState(0);
  const [hovering, setHovering] = useState(false);
  const refs = useRef<(HTMLElement | null)[]>([]);
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.index));
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  const go = (i: number) => refs.current[i]?.scrollIntoView({ behavior: "smooth", block: "center" });

  return (
    <section id="product" className="relative mx-auto max-w-[1280px] scroll-mt-20 px-5 sm:px-8" aria-label="Product tour">
      <div className="lg:grid lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-14">
        {/* Chapters */}
        <ol>
          {CHAPTERS.map((c, i) => {
            const Screen = SCREENS[i]!;
            return (
              <li
                key={c.id}
                id={c.id}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                data-index={i}
                className="flex scroll-mt-24 flex-col justify-center py-16 lg:min-h-[88vh] lg:py-0"
              >
                <div className={cn("relative transition-transform duration-500 lg:max-w-md lg:pl-6", active === i ? "lg:translate-y-0" : "lg:translate-y-2")}>
                  <span aria-hidden="true" className={cn("absolute top-1 bottom-1 left-0 hidden w-0.5 rounded-full transition-colors duration-500 lg:block", active === i ? "bg-primary" : "bg-white/10")} />
                  <p className="flex items-center gap-3 text-xs font-medium tracking-[0.18em] text-primary uppercase">
                    <span className="tabular text-muted">0{i + 1}</span>
                    <span className="h-px w-8 bg-primary/40" aria-hidden="true" />
                    {c.eyebrow}
                  </p>
                  <h2 className="display mt-4 text-[clamp(1.9rem,3.4vw,2.75rem)] leading-[1.06] text-fg">{c.title}</h2>
                  <p className="mt-4 text-base leading-7 text-muted">{c.body}</p>
                  <ul className="mt-6 space-y-2.5">
                    {c.points.map((p) => (
                      <li key={p} className="flex items-center gap-2.5 text-sm text-fg">
                        <span className="grid size-5 place-items-center rounded-full bg-primary/15 text-primary"><Check className="size-3" aria-hidden="true" /></span>
                        {p}
                      </li>
                    ))}
                  </ul>
                  <Link href={c.href} className="mt-7 inline-flex items-center gap-1.5 text-sm font-medium text-fg underline decoration-border-strong underline-offset-[6px] transition-colors hover:decoration-primary">
                    {c.cta} <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>
                {/* Small screens: the screen sits under its chapter. */}
                <div className="mt-10 h-[460px] lg:hidden">
                  {wide === false && Math.abs(active - i) <= 1 ? <Screen /> : null}
                </div>
              </li>
            );
          })}
        </ol>

        {/* Pinned stage */}
        <div className="hidden lg:block">
          <div className="sticky top-[max(6rem,calc(50vh-300px))] h-[600px]">
            <div
              ref={stage}
              className="relative h-full"
              onPointerEnter={() => setHovering(true)}
              onPointerLeave={() => setHovering(false)}
            >
              <div className="pointer-events-none absolute -inset-16 bg-[radial-gradient(closest-side,rgba(250,100,54,.16),transparent)]" aria-hidden="true" />
              {SCREENS.map((Screen, i) => (
                <div
                  key={i}
                  data-screen={i}
                  aria-hidden={active !== i}
                  inert={active !== i}
                  className={cn(
                    "absolute inset-0 transition-[opacity,transform] duration-700 ease-[cubic-bezier(.2,.8,.2,1)] will-change-[opacity,transform]",
                    active === i ? "translate-y-0 scale-100 opacity-100" : i < active ? "-translate-y-8 scale-[.97] opacity-0" : "translate-y-8 scale-[.97] opacity-0",
                  )}
                >
                  {/* Only the current screen and its neighbours are mounted, so off-screen clocks and charts do no work. */}
                  {wide && Math.abs(active - i) <= 1 ? <Screen /> : null}
                </div>
              ))}
              <GuideCursor stage={stage} active={active} paused={hovering} />
            </div>
            {/* Progress rail */}
            <nav aria-label="Tour sections" className="absolute top-1/2 -right-8 flex -translate-y-1/2 flex-col gap-3 xl:-right-10">
              {CHAPTERS.map((c, i) => (
                <button key={c.id} onClick={() => go(i)} aria-label={c.eyebrow} aria-current={active === i ? "step" : undefined} className="group flex items-center justify-end">
                  <span className={cn("block w-1.5 rounded-full transition-all duration-500", active === i ? "h-8 bg-primary" : "h-1.5 bg-white/20 group-hover:bg-white/40")} />
                </button>
              ))}
            </nav>
            <p className="mt-4 text-center text-xs text-muted">{hovering ? "Your turn: click around." : "Hover the screen to try it yourself."}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
