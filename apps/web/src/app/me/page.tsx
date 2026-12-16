import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarCheck2, Camera, Clock3, Coffee, FileText, FolderKanban, Hand, Target, Timer, Video } from "lucide-react";
import { greeting, hm, hhmm, localParts, percent } from "@dreampulse/core";
import { Button, Chip, EmptyState, Panel, Progress, StatCard, cn } from "@dreampulse/ui";
import { WeekBars } from "@dreampulse/ui/charts";
import { RealtimeRefresh } from "@/components/admin/realtime-refresh";
import { BirthdaysPanel, MyBirthdayWish } from "@/components/birthdays";
import { CaptureThumb } from "@/components/capture-thumb";
import { loadBirthdays } from "@/lib/data/birthdays";
import { JoinButton } from "@/components/meetings/meeting-live";
import { MeetingRow } from "@/components/meetings/meeting-row";
import { PageHeader } from "@/components/page-header";
import { SegmentedLinks } from "@/components/segmented-links";
import { loadMyReport, loadToday, secondsOf } from "@/lib/data/me";
import { loadMyMeetings } from "@/lib/data/meetings";
import { fmtDate } from "@/lib/labels";
import { reportRange } from "@/lib/report-range";
import { companyFeatures, requireArea } from "@/lib/session";
import { ActivityMonitor, UsagePanel } from "./activity-panels";
import { MonitorHero } from "./monitor-hero";

export const metadata: Metadata = { title: "My dashboard" };

const TABS = [
  { value: "today", label: "Today" },
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "last-month", label: "Last month" },
];

export default async function MeDashboard({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { session, supabase, company } = await requireArea("me");
  const C = company.company_id;
  const d = await loadToday(supabase, company, session.user_id);
  const asked = (await searchParams).range;
  const range = reportRange(TABS.some((t) => t.value === asked) ? asked : "today", d.today);
  const [report, meetings, device, features, birthdays] = await Promise.all([
    loadMyReport(supabase, C, session.user_id, range.from, range.to),
    loadMyMeetings(supabase, C),
    supabase.from("devices").select("name, status, last_heartbeat_at").eq("company_id", C).eq("user_id", session.user_id).neq("status", "revoked").order("last_heartbeat_at", { ascending: false, nullsFirst: false }).limit(1).maybeSingle(),
    companyFeatures(C),
    loadBirthdays(supabase, C, 7),
  ]);
  const myBirthday = birthdays.list.some((b) => b.userId === session.user_id && b.daysAway === 0);
  const hour = localParts(d.now, d.tz).hour;
  const first = session.full_name.split(" ")[0];
  const openToday = d.open && d.open.company_id === C ? d.open : null;
  // The open work entry is ticked live in the client; everything closed today is counted here.
  const closedWorkToday = d.totals.work - (openToday?.kind === "work" ? secondsOf(openToday, 0, Infinity, d.now) : 0);
  const capturesOn = !!d.policy?.screenshots_enabled && features.has("screenshots");
  const todayLabel = new Intl.DateTimeFormat("en-GB", { timeZone: d.tz, weekday: "long", day: "numeric", month: "long" }).format(d.now);
  const coming = meetings.filter((m) => m.endsAt > d.now && !m.cancelled).slice(0, 4);
  // Today's totals run ahead of the daily roll-up while a clock is open.
  const includesToday = range.to === d.today;
  const worked = range.key === "today" ? d.totals.work : report.worked + (includesToday ? Math.max(0, d.totals.work - report.workedToday) : 0);
  const goal = range.key === "today" ? (d.shift?.goalSeconds ?? 0) : report.goal;

  return (
    <>
      <PageHeader
        title={`${greeting(hour)}, ${first}`}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {todayLabel}
            {d.shift ? ` · ${d.shift.name} shift ${d.shift.start}–${d.shift.end}` : " · No shift scheduled"} <RealtimeRefresh companyId={C} minIntervalMs={10_000} />
          </span>
        }
        actions={
          <Button asChild variant="secondary">
            <Link href="/me/timesheet">
              <FileText /> Timesheet
            </Link>
          </Button>
        }
      />


      {myBirthday ? <MyBirthdayWish name={session.full_name} from={birthdays.from} company={company.company_name} /> : null}

      <MonitorHero
        tz={d.tz}
        entries={d.entries}
        openKind={(openToday?.kind as "work" | "break" | "auto_break" | "idle" | undefined) ?? null}
        openStartedAt={openToday ? Date.parse(openToday.started_at) : null}
        projectName={openToday?.project_id ? (d.projects.find((p) => p.id === openToday.project_id)?.name ?? null) : null}
        baseWorkSeconds={closedWorkToday}
        goalSeconds={d.shift?.goalSeconds ?? 0}
        shift={d.shift}
        firstIn={d.firstIn}
        device={device.data ? { name: device.data.name, status: device.data.status, lastSeen: device.data.last_heartbeat_at ? Date.parse(device.data.last_heartbeat_at) : null } : null}
        renderedAt={d.now}
      />

      <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2">
        <StatCard label="Logged to projects" value={hm(d.totals.logged)} icon={<FolderKanban />} note={d.totals.work ? `${percent(d.totals.logged, d.totals.work)}% of work time` : "No time yet today"} tone={d.totals.work ? "up" : "muted"} />
        <StatCard label="Unlogged" value={hm(d.totals.unlogged)} icon={<Timer />} note={d.totals.unlogged > 0 ? "Pick a project in the desktop app" : "Everything is logged"} tone={d.totals.unlogged > 1800 ? "warn" : "muted"} />
        <StatCard label="Breaks" value={hm(d.totals.break + d.totals.auto_break)} icon={<Coffee />} note={`${d.breaks.length} break${d.breaks.length === 1 ? "" : "s"} today`} />
        <StatCard label="Activity" value={d.coverage === null ? "—" : `${d.coverage}%`} icon={<Hand />} note="Signal only, not a performance score" />
      </div>

      <div className="mt-5 grid items-start gap-5 xl:grid-cols-[1.4fr_1fr]">
        <ActivityMonitor slots={d.activity} coverage={d.coverage} />
        <Panel title="Upcoming meetings" subtitle={coming.length ? "Join straight from here" : undefined} action={<Button asChild variant="ghost" size="sm"><Link href="/me/meetings">All meetings <ArrowRight /></Link></Button>}>
          {coming.length === 0 ? (
            <EmptyState icon={<Video />} title="No meetings coming up" description="You are notified as soon as you are added to one." className="py-8" />
          ) : (
            <ul className="space-y-5">
              {coming.map((m) => (
                <li key={m.id}>
                  <MeetingRow meeting={m} tz={d.tz} now={d.now} compact isNew={m.isNew} actions={m.joinUrl ? <JoinButton id={m.id} url={m.joinUrl} title={m.title} startsAt={m.startsAt} renderedAt={d.now} /> : null} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <BirthdaysPanel className="mt-5" list={birthdays.list} me={session.user_id} admin={false} missingOwn={!session.profile?.date_of_birth} />

      {features.has("screenshots") ? (
        <Panel
          className="mt-5"
          title="Today’s screenshots"
          subtitle={capturesOn ? `Every ${d.policy?.capture_interval_minutes} min from clock-in to clock-out · deleted after ${d.policy?.retention_days} days` : "Your company has screenshots turned off"}
          action={<Button asChild variant="ghost" size="sm"><Link href="/me/captures">Open gallery <ArrowRight /></Link></Button>}
        >
          {!capturesOn ? (
            <EmptyState icon={<Camera />} title="Screenshots are off" description="Your company’s policy does not take any. See What is collected for details." className="py-8" />
          ) : d.captures.length === 0 ? (
            <EmptyState icon={<Camera />} title="No screenshots yet" description="They are taken from clock-in to clock-out, never while you are clocked out or in private windows." className="py-8" />
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
              {d.captures.map((c, i) => (
                <li key={c.id} className={cn("min-w-0", i === 0 && "col-span-2 row-span-2")}>
                  <CaptureThumb url={c.url} skipped={c.skipped} alt={`Screenshot at ${hhmm(c.at, d.tz)}${c.app ? `, ${c.app}` : ""}`} />
                  <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1.5 text-fg tabular">
                      {i === 0 ? <span className="size-1.5 rounded-full bg-success shadow-[0_0_8px_var(--dp-success)]" aria-hidden="true" /> : null}
                      {hhmm(c.at, d.tz)}
                      {i === 0 ? <span className="text-muted">· latest</span> : null}
                    </span>
                    <span className="truncate text-muted">{c.skipped ? "Skipped" : (c.app ?? "")}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      ) : null}

      <div id="report" className="mt-9 mb-4 flex scroll-mt-20 flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="display text-xl text-fg">My report</h2>
          <p className="mt-0.5 text-sm text-muted">
            {range.from === range.to ? fmtDate(range.from, { weekday: "long", day: "numeric", month: "long" }) : `${fmtDate(range.from, { day: "numeric", month: "short" })} – ${fmtDate(range.to, { day: "numeric", month: "short", year: "numeric" })}`}
          </p>
        </div>
        <SegmentedLinks label="Report period" active={range.key} items={TABS.map((t) => ({ ...t, href: t.value === "today" ? "/me#report" : `/me?range=${t.value}#report` }))} />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2">
        <StatCard label="Hours worked" value={hm(worked)} icon={<Clock3 />} note={goal ? `${hm(goal)} scheduled` : "No schedule"} tone={worked ? "up" : "muted"} />
        <StatCard label="Goal reached" value={goal ? `${percent(worked, goal)}%` : "—"} icon={<Target />} note={report.daysWorked > 1 ? `${hm(Math.round(worked / report.daysWorked))} a day on average` : "Worked against scheduled hours"} />
        <StatCard label="On time" value={report.daysWorked ? `${percent(report.daysWorked - report.lateDays, report.daysWorked)}%` : "—"} icon={<CalendarCheck2 />} note={report.daysWorked ? (report.lateDays ? `${report.lateDays} late start${report.lateDays === 1 ? "" : "s"}` : `${report.daysWorked} day${report.daysWorked === 1 ? "" : "s"}, none late`) : "No days worked"} tone={report.lateDays ? "warn" : report.daysWorked ? "up" : "muted"} />
        <StatCard label="Breaks and leave" value={hm(range.key === "today" ? d.totals.break + d.totals.auto_break : report.breaks)} icon={<Coffee />} note={report.leaveDays ? `${report.leaveDays} day${report.leaveDays === 1 ? "" : "s"} on leave` : "No leave taken"} />
      </div>
      <div className={cn("mt-5 grid items-start gap-5", report.sites.length > 0 && "xl:grid-cols-2")}>
        <UsagePanel kind="apps" rows={report.apps} range={range.label} tracked={d.policy?.track_apps ?? true} />
        {report.sites.length ? <UsagePanel kind="sites" rows={report.sites} range={range.label} tracked /> : null}
      </div>

      <div className="mt-5 grid items-start gap-5 xl:grid-cols-[1.1fr_1fr]">
        <Panel title="Assigned projects" subtitle="Time today and in total" action={<Button asChild variant="ghost" size="sm"><Link href="/me/projects">All projects <ArrowRight /></Link></Button>}>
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
                        <p className="flex min-w-0 items-center gap-2.5 text-sm font-medium text-fg">
                          <span className="truncate">{p.name}</span>
                          {running ? <Chip tone="success">Running</Chip> : null}
                        </p>
                        <p className="shrink-0 text-sm text-muted tabular">
                          {hm(p.todaySeconds)} today · {hm(p.totalSeconds, { short: true })}
                        </p>
                      </div>
                      {budget ? <Progress value={p.totalSeconds} max={budget} className="mt-2" label={`${p.name} budget used`} tone={p.totalSeconds > budget ? "danger" : "gradient"} /> : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
        <div className="space-y-5">
          <Panel title="This week" subtitle={`${hm(d.week.reduce((s, w) => s + w.seconds, 0))} worked`}>
            <WeekBars data={d.week.map((w) => ({ label: w.label, hours: Math.round((w.seconds / 3600) * 10) / 10 }))} highlight={d.week.find((w) => w.date === d.today)?.label} ariaLabel="Hours worked per day this week" height={190} />
          </Panel>
          <Panel title="Breaks today" subtitle={d.shift ? `${d.shift.breakMinutes} min scheduled` : undefined}>
            {d.breaks.length === 0 ? (
              <p className="text-sm text-muted">No breaks yet. Start one from the desktop app; it is not counted as work time.</p>
            ) : (
              <ul className="divide-y divide-border">
                {d.breaks.map((b, i) => (
                  <li key={i} className="flex items-center justify-between py-3 text-sm first:pt-0 last:pb-0">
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
      </div>
    </>
  );
}
