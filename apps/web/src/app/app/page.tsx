import type { Metadata } from "next";
import Link from "next/link";
import { BrandIcon } from "@/components/brand-icon";
import { TeamPulse } from "@/components/admin/team-pulse";
import { ArrowRight, CalendarCheck, Clock3, FolderKanban, Inbox, UsersRound } from "lucide-react";
import { greeting, hm, localParts, percent, hhmm } from "@dreampulse/core";
import { Avatar, Button, Chip, EmptyState, Panel, Progress, SegmentBar, StatCard, STATUS_TONE } from "@dreampulse/ui";
import { AreaTrend, Donut } from "@dreampulse/ui/charts";
import { PageHeader } from "@/components/page-header";
import { RealtimeRefresh } from "@/components/admin/realtime-refresh";
import { ReviewButtons } from "@/components/admin/review-buttons";
import { MiniPulse } from "@/components/admin/mini-pulse";
import { LIVE_TONE, loadCompanyToday } from "@/lib/data/admin";
import { adminCounts } from "@/lib/data/admin-counts";
import { CORRECTION_LABEL, LIVE_LABEL, fmtDate } from "@/lib/labels";
import { requireArea } from "@/lib/session";

export const metadata: Metadata = { title: "Dashboard" };

const DONUT = [
  { key: "working", name: "Working", color: "#FA6436" },
  { key: "on_break", name: "On break", color: "#FAAC36" },
  { key: "auto_break", name: "Auto-break", color: "#A78BFA" },
  { key: "not_started", name: "Not started", color: "#4a423d" },
  { key: "on_leave", name: "On leave", color: "#E8527A" },
  { key: "offline", name: "Offline", color: "#2a2521" },
];

export default async function AdminDashboard() {
  const { session, supabase, company } = await requireArea("app");
  const d = await loadCompanyToday(supabase, company);
  const C = company.company_id;
  const [leave, corrections] = await Promise.all([
    supabase.from("leave_requests").select("id, user_id, starts_on, ends_on, days, type:leave_types(name)").eq("company_id", C).eq("status", "pending").order("created_at").limit(4),
    supabase.from("time_corrections").select("id, user_id, kind, work_date, minutes").eq("company_id", C).eq("status", "pending").order("created_at").limit(4),
  ]);
  const nameOf = new Map(d.members.map((m) => [m.user_id, m.name]));
  const photoOf = new Map(d.members.map((m) => [m.user_id, m.avatar]));
  const approvals = [
    ...(leave.data ?? []).map((r) => ({ id: r.id, uid: r.user_id, kind: "leave" as const, who: nameOf.get(r.user_id) ?? "Someone", what: `${r.type?.name ?? "Leave"} · ${fmtDate(r.starts_on)}${r.ends_on !== r.starts_on ? `–${fmtDate(r.ends_on)}` : ""}`, label: "Leave" })),
    ...(corrections.data ?? []).map((r) => ({ id: r.id, uid: r.user_id, kind: "correction" as const, who: nameOf.get(r.user_id) ?? "Someone", what: `${CORRECTION_LABEL[r.kind]} · ${fmtDate(r.work_date)}${r.minutes ? ` · ${r.minutes} min` : ""}`, label: "Correction" })),
  ].slice(0, 5);
  const pendingTotal = (await adminCounts(supabase, C)).approvals;
  const total = d.members.length;
  const hour = localParts(d.now, d.tz).hour;
  const first = session.full_name.split(" ")[0];
  const nowLabel = hhmm(d.now, d.tz);
  const nowSlot = d.coverage.filter((c) => c.clockedIn !== null).at(-1)?.label;
  const roster = [...d.roster].sort((a, b) => {
    const order = ["working", "on_break", "auto_break", "idle", "not_started", "on_leave", "offline"];
    return order.indexOf(a.live?.status ?? "not_started") - order.indexOf(b.live?.status ?? "not_started") || a.name.localeCompare(b.name);
  });

  return (
    <>
      <PageHeader
        title={`${greeting(hour)}, ${first}`}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {company.company_name} · {total} people · local time {nowLabel} <RealtimeRefresh companyId={C} />
          </span>
        }
        actions={
          <>
            <Button asChild variant="secondary">
              <Link href="/app/reports">Export</Link>
            </Button>
            <Button asChild>
              <Link href="/app/people?new=1">Add employee</Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="On shift" value={d.totals.onShift} suffix={<span className="text-lg text-muted">/ {total}</span>} icon={<UsersRound />} note={`${d.counts.working ?? 0} working now`} tone="up" />
        <StatCard label="On-time arrivals" value={d.totals.arrived ? `${percent(d.totals.onTime, d.totals.arrived)}%` : "—"} icon={<Clock3 />} note={`${d.totals.arrived - d.totals.onTime} late of ${d.totals.arrived} arrived`} tone={d.totals.arrived - d.totals.onTime > 2 ? "warn" : "up"} />
        <StatCard label="Net hours today" value={hm(d.totals.work, { short: true })} icon={<CalendarCheck />} note="Work time, breaks excluded" />
        <StatCard label="Logged to projects" value={`${percent(d.totals.logged, d.totals.work)}%`} icon={<FolderKanban />} note={`${hm(d.totals.work - d.totals.logged)} unassigned`} tone={percent(d.totals.logged, d.totals.work) < 85 ? "warn" : "up"} />
        <StatCard label="Pending approvals" value={pendingTotal} icon={<Inbox />} note={pendingTotal ? "Waiting for you" : "All clear"} tone={pendingTotal ? "warn" : "muted"} />
      </div>

      <div className="mt-5">
        <TeamPulse roster={d.roster} now={d.now} />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        <Panel title="Attendance and coverage" subtitle="Clocked in versus scheduled, every 30 minutes" action={<span className="flex items-center gap-4 text-xs text-muted"><span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-primary" />Clocked in</span><span className="flex items-center gap-1.5"><span className="h-0 w-4 border-t-2 border-dashed border-[#8e8782]" />Scheduled</span></span>}>
          <AreaTrend data={d.coverage} x="label" y="clockedIn" yName="Clocked in" compare="scheduled" compareName="Scheduled" nowX={nowSlot} height={280} ariaLabel="People clocked in compared with people scheduled through the day" />
        </Panel>
        <Panel title="Live status" subtitle="Right now">
          <div className="flex flex-col items-center gap-6 sm:flex-row xl:flex-col 2xl:flex-row">
            <Donut
              data={DONUT.map((s) => ({ name: s.name, value: d.counts[s.key] ?? 0, color: s.color }))}
              size={180}
              ariaLabel="Live status of everyone in the company"
              center={
                <>
                  <span className="display text-4xl text-fg tabular">{d.counts.working ?? 0}</span>
                  <span className="text-xs text-muted">working</span>
                </>
              }
            />
            <ul className="w-full space-y-2.5 text-sm">
              {DONUT.filter((s) => (d.counts[s.key] ?? 0) > 0 || s.key !== "offline").map((s) => (
                <li key={s.key} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2.5 text-muted">
                    <span className="size-2.5 rounded-full" style={{ background: s.color }} aria-hidden="true" />
                    {s.name}
                  </span>
                  <span className="text-fg tabular">{d.counts[s.key] ?? 0}</span>
                </li>
              ))}
            </ul>
          </div>
        </Panel>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <Panel title="Department coverage" subtitle="Working now, one block per person">
          <ul className="space-y-4">
            {d.departments.map((dep) => (
              <li key={dep.name}>
                <div className="mb-2 flex justify-between text-sm">
                  <span className="text-fg">{dep.name}</span>
                  <span className="text-muted tabular">
                    {dep.working}/{dep.total}
                  </span>
                </div>
                <SegmentBar filled={dep.working} total={dep.total} label={`${dep.working} of ${dep.total} working in ${dep.name}`} />
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Project utilization" subtitle="Today" action={<Button asChild variant="ghost" size="sm"><Link href="/app/projects">Projects</Link></Button>}>
          {d.projects.length === 0 ? (
            <EmptyState icon={<FolderKanban />} title="No time logged yet today" />
          ) : (
            <>
              <div className="mb-5 flex h-3 overflow-hidden rounded-full bg-track" role="img" aria-label="Share of today’s time by project">
                {d.projects.map((p) => (
                  <span key={p.name} style={{ width: `${percent(p.seconds, d.totals.work)}%`, background: p.color }} />
                ))}
              </div>
              <ul className="space-y-2.5 text-sm">
                {d.projects.slice(0, 7).map((p) => (
                  <li key={p.name} className="flex items-center justify-between gap-3">
                    <span className={`flex items-center gap-2.5 ${p.id ? "text-muted" : "text-accent"}`}>
                      <span className="size-2.5 rounded-full" style={{ background: p.color }} aria-hidden="true" />
                      {p.name}
                    </span>
                    <span className="text-fg tabular">{hm(p.seconds)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>
        <Panel title="Approvals" subtitle={`${pendingTotal} waiting`} action={<Button asChild variant="ghost" size="sm"><Link href="/app/approvals">Open queue <ArrowRight /></Link></Button>} className="lg:col-span-2 xl:col-span-1">
          {approvals.length === 0 ? (
            <EmptyState icon={<Inbox />} title="Nothing waiting" description="New leave and time corrections show up here." />
          ) : (
            <ul className="divide-y divide-border">
              {approvals.map((a) => (
                <li key={a.id} className="flex items-center gap-3 py-3">
                  <Avatar name={a.who} src={photoOf.get(a.uid)} size={34} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-fg">{a.who}</p>
                    <p className="truncate text-xs text-muted">{a.what}</p>
                  </div>
                  <ReviewButtons kind={a.kind} id={a.id} size="sm" />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        <Panel title="Live roster" subtitle="Today’s pulse for each person" action={<Button asChild variant="ghost" size="sm"><Link href="/app/live">Live board <ArrowRight /></Link></Button>} bodyClassName="-mx-6 -mb-6 overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted">
                <th scope="col" className="px-6 py-3 font-normal">Person</th>
                <th scope="col" className="px-3 py-3 font-normal">Status</th>
                <th scope="col" className="px-3 py-3 font-normal">Today</th>
                <th scope="col" className="px-3 py-3 text-right font-normal">Worked</th>
                <th scope="col" className="px-6 py-3 font-normal">Project</th>
              </tr>
            </thead>
            <tbody>
              {roster.slice(0, 10).map((r) => {
                const s = r.live?.status ?? "not_started";
                return (
                  <tr key={r.user_id} className="border-b border-border/70 last:border-0">
                    <td className="px-6 py-3">
                      <Link href={`/app/people/${r.user_id}`} className="flex items-center gap-3 hover:text-primary">
                        <Avatar name={r.name} src={r.avatar} size={32} presence={LIVE_TONE[s]} />
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-fg">{r.name}</span>
                          <span className="block truncate text-xs text-muted">{r.department ?? r.title}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-3 py-3">
                      <Chip tone={STATUS_TONE[s] ?? "neutral"}>{LIVE_LABEL[s] ?? s}</Chip>
                      {r.late > 0 ? <span className="ml-2 text-xs text-danger">{r.late}m late</span> : null}
                    </td>
                    <td className="px-3 py-3">
                      <MiniPulse segments={r.segments} windowStart={d.windowStart} windowEnd={d.windowEnd} now={d.now} />
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap text-fg tabular">{hm(r.work)}</td>
                    <td className="max-w-[180px] truncate px-6 py-3 whitespace-nowrap text-muted">{r.project ?? (s === "working" ? <span className="text-accent">Unassigned</span> : "—")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Panel>
        <Panel title="Top applications" subtitle="Today, across the company" action={<Button asChild variant="ghost" size="sm"><Link href="/app/activity">Activity</Link></Button>}>
          {d.apps.length === 0 ? (
            <p className="text-sm text-muted">No application data today. App tracking may be off in your policy.</p>
          ) : (
            <ul className="space-y-4">
              {d.apps.map((a) => (
                <li key={a.name} className="flex items-center gap-3">
                  <BrandIcon name={a.name} size={30} />
                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex justify-between gap-2 text-sm">
                      <span className="truncate text-fg">{a.name}</span>
                      <span className="text-muted tabular">{hm(a.seconds)}</span>
                    </div>
                    <Progress value={a.seconds} max={d.apps[0]!.seconds} label={`${a.name} time`} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
      <p className="mt-6 text-xs text-faint">Interaction data is a signal for coverage, never a score. DreamPulse does not rank people.</p>
    </>
  );
}
