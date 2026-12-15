import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Camera, Coffee, FolderKanban, Hand, Timer } from "lucide-react";
import { greeting, hm, hhmm, localParts, percent } from "@dreampulse/core";
import { Button, Chip, EmptyState, Panel, Progress, StatCard } from "@dreampulse/ui";
import { WeekBars } from "@dreampulse/ui/charts";
import { PageHeader } from "@/components/page-header";
import { CaptureThumb } from "@/components/capture-thumb";
import { loadToday, secondsOf } from "@/lib/data/me";
import { requireArea } from "@/lib/session";
import { TrackerHero } from "./tracker-hero";
import { SwitchProject } from "./switch-project";

export const metadata: Metadata = { title: "My dashboard" };

export default async function MeDashboard() {
  const { session, supabase, company } = await requireArea("me");
  const d = await loadToday(supabase, company, session.user_id);
  const hour = localParts(d.now, d.tz).hour;
  const first = session.full_name.split(" ")[0];
  const openToday = d.open && d.open.company_id === company.company_id ? d.open : null;
  // The open work entry is ticked live in the client; everything closed today is counted here.
  const closedWorkToday = d.totals.work - (openToday?.kind === "work" ? secondsOf(openToday, 0, Infinity, d.now) : 0);
  const capturesOn = !!d.policy?.screenshots_enabled;
  const todayLabel = new Intl.DateTimeFormat("en-GB", { timeZone: d.tz, weekday: "long", day: "numeric", month: "long" }).format(d.now);

  return (
    <>
      <PageHeader
        title={`${greeting(hour)}, ${first}`}
        description={
          <>
            {todayLabel}
            {d.shift ? ` · ${d.shift.name} shift ${d.shift.start}–${d.shift.end}` : " · No shift scheduled"}
          </>
        }
        actions={
          capturesOn ? (
            <Chip tone="primary">Capture on · visible to you</Chip>
          ) : (
            <Chip tone="neutral">Captures off</Chip>
          )
        }
      />

      {!d.acknowledged ? (
        <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-primary/30 bg-primary/[.08] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-fg">{(d.policy?.version ?? 1) > 1 ? `Your company updated its capture policy to version ${d.policy?.version}.` : `See what DreamPulse records for ${company.company_name} before you start.`} Read it and accept it to continue.</p>
          <Button asChild size="sm">
            <Link href="/me/collected">Review policy</Link>
          </Button>
        </div>
      ) : null}

      <TrackerHero
        companyId={company.company_id}
        tz={d.tz}
        entries={d.entries}
        openKind={(openToday?.kind as "work" | "break" | "auto_break" | "idle" | undefined) ?? null}
        openProjectId={openToday?.project_id ?? null}
        openStartedAt={openToday ? Date.parse(openToday.started_at) : null}
        baseWorkSeconds={closedWorkToday}
        goalSeconds={d.shift?.goalSeconds ?? 0}
        shift={d.shift}
        projects={d.projects.map((p) => ({ id: p.id, name: p.name, code: p.code }))}
        firstIn={d.firstIn}
        renderedAt={d.now}
      />

      <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2">
        <StatCard label="Logged to projects" value={hm(d.totals.logged)} icon={<FolderKanban />} note={d.totals.work ? `${percent(d.totals.logged, d.totals.work)}% of work time` : "Clock in to start"} tone={d.totals.work ? "up" : "muted"} />
        <StatCard label="Unlogged" value={hm(d.totals.unlogged)} icon={<Timer />} note={d.totals.unlogged > 0 ? "Pick a project to log it" : "Everything is logged"} tone={d.totals.unlogged > 1800 ? "warn" : "muted"} />
        <StatCard label="Breaks" value={hm(d.totals.break + d.totals.auto_break)} icon={<Coffee />} note={`${d.breaks.length} break${d.breaks.length === 1 ? "" : "s"} today`} />
        <StatCard label="Interaction coverage" value={d.coverage === null ? "—" : `${d.coverage}%`} icon={<Hand />} note="Signal only, not a performance score" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.1fr_1fr]">
        <Panel title="Assigned projects" subtitle="Time today and in total" action={<Button asChild variant="ghost" size="sm"><Link href="/me/projects">All projects</Link></Button>}>
          {d.projects.length === 0 ? (
            <EmptyState icon={<FolderKanban />} title="No projects assigned" description="Your time is still recorded, as unassigned. Ask your admin to assign the projects you work on." />
          ) : (
            <ul className="divide-y divide-border">
              {d.projects.map((p) => {
                const budget = (p.budget_hours ?? 0) * 3600;
                const running = openToday?.kind === "work" && openToday.project_id === p.id;
                return (
                  <li key={p.id} className="flex items-center gap-4 py-3.5">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ background: p.color }} aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-3">
                        <p className="truncate text-sm font-medium text-fg">{p.name}</p>
                        <p className="text-sm text-muted tabular">{hm(p.todaySeconds)} today</p>
                      </div>
                      {budget ? <Progress value={p.totalSeconds} max={budget} className="mt-2" label={`${p.name} budget used`} tone={p.totalSeconds > budget ? "danger" : "gradient"} /> : null}
                    </div>
                    {running ? <Chip tone="success">Running</Chip> : <SwitchProject companyId={company.company_id} projectId={p.id} working={openToday?.kind === "work"} clockedIn={!!openToday} />}
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel title="Breaks today" subtitle={d.shift ? `${d.shift.breakMinutes} min scheduled` : undefined}>
          {d.breaks.length === 0 ? (
            <EmptyState icon={<Coffee />} title="No breaks yet" description="Take a break from the tracker; it is not counted as work time." />
          ) : (
            <ul className="divide-y divide-border">
              {d.breaks.map((b, i) => (
                <li key={i} className="flex items-center justify-between py-3 text-sm">
                  <span className="flex items-center gap-3">
                    <Chip tone={b.kind === "auto_break" ? "violet" : "warning"}>{b.kind === "auto_break" ? "Auto-break" : "Break"}</Chip>
                    <span className="text-muted tabular">
                      {hhmm(b.start, d.tz)} – {b.end ? hhmm(b.end, d.tz) : "now"}
                    </span>
                  </span>
                  <span className="text-fg tabular">{hm(Math.round(((b.end ?? d.now) - b.start) / 1000))}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Panel
          title="Recent captures"
          subtitle={capturesOn ? `Every ${d.policy?.capture_interval_minutes} min while working · deleted after ${d.policy?.retention_days} days` : "Your company has screen captures turned off"}
          action={<Button asChild variant="ghost" size="sm"><Link href="/me/captures">Open gallery <ArrowRight className="size-4" /></Link></Button>}
        >
          {!capturesOn ? (
            <EmptyState icon={<Camera />} title="Captures are off" description="Your company’s policy does not take screen captures. See What is collected for details." />
          ) : d.captures.length === 0 ? (
            <EmptyState icon={<Camera />} title="No captures yet" description="Captures happen only while you are clocked in and working, never on breaks or in private windows." />
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {d.captures.map((c) => (
                <li key={c.id}>
                  <CaptureThumb url={c.url} skipped={c.skipped} alt={`Capture at ${hhmm(c.at, d.tz)}${c.app ? `, ${c.app}` : ""}`} />
                  <div className="mt-1.5 flex items-center justify-between text-xs">
                    <span className="text-muted tabular">{hhmm(c.at, d.tz)}</span>
                    <span className={c.skipped ? "text-faint" : "text-success"}>{c.skipped ? "Skipped" : "Uploaded"}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="This week" subtitle={`${hm(d.week.reduce((s, w) => s + w.seconds, 0))} worked`}>
          <WeekBars data={d.week.map((w) => ({ label: w.label, hours: Math.round((w.seconds / 3600) * 10) / 10 }))} highlight={d.week.find((w) => w.date === d.today)?.label} ariaLabel="Hours worked per day this week" />
        </Panel>
      </div>
    </>
  );
}
