import type { Metadata } from "next";
import Link from "next/link";
import { AlarmClock, CalendarClock, Clock3, Download, TimerOff } from "lucide-react";
import { addDays, hm, localDate, startOfWeek } from "@dreampulse/core";
import { Avatar, Button, Chip, EmptyState, Panel, Progress, StatCard, cn } from "@dreampulse/ui";
import { AreaTrend } from "@dreampulse/ui/charts";
import { PageHeader } from "@/components/page-header";
import { WeekNav } from "@/components/week-nav";
import { loadCompanyToday, loadMembers } from "@/lib/data/admin";
import { fmtDate } from "@/lib/labels";
import { requireArea } from "@/lib/session";

export const metadata: Metadata = { title: "Attendance" };

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ week?: string; dept?: string }> }) {
  const { supabase, company } = await requireArea("app", "/app/attendance");
  const sp = await searchParams;
  const tz = company.timezone;
  const C = company.company_id;
  const today = localDate(Date.now(), tz);
  const currentWeek = startOfWeek(today);
  const weekStart = sp.week && /^\d{4}-\d{2}-\d{2}$/.test(sp.week) ? startOfWeek(sp.week) : currentWeek;
  const weekEnd = addDays(weekStart, 6);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const [members, att, todayData] = await Promise.all([
    loadMembers(supabase, C, { tracked: true }),
    supabase.from("attendance_days").select("user_id, work_date, work_seconds, goal_seconds, late_minutes, status, first_in").eq("company_id", C).gte("work_date", weekStart).lte("work_date", weekEnd),
    weekStart === currentWeek ? loadCompanyToday(supabase, company) : Promise.resolve(null),
  ]);
  const dept = sp.dept ?? "";
  const shown = members.filter((m) => !dept || m.department === dept);
  const cell = new Map((att.data ?? []).map((a) => [`${a.user_id}|${a.work_date}`, a]));
  const rows = att.data ?? [];
  const worked = rows.filter((r) => r.first_in);
  const late = worked.filter((r) => r.late_minutes > 0);
  const missing = rows.filter((r) => r.status === "missing_clock_out");
  const overtime = rows.reduce((s, r) => s + (r.status === "complete" && r.goal_seconds ? Math.max(0, r.work_seconds - r.goal_seconds) : 0), 0);
  const exceptions = [
    ...missing.map((r) => ({ key: `m${r.user_id}${r.work_date}`, user: r.user_id, date: r.work_date, kind: "Missing clock-out", tone: "danger" as const })),
    ...late.filter((r) => r.late_minutes >= 10).map((r) => ({ key: `l${r.user_id}${r.work_date}`, user: r.user_id, date: r.work_date, kind: `${r.late_minutes} min late`, tone: "warning" as const })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const nameOf = new Map(members.map((m) => [m.user_id, m.name]));
  const depts = [...new Set(members.map((m) => m.department).filter(Boolean))] as string[];

  return (
    <>
      <PageHeader
        title="Attendance"
        description={`Week of ${fmtDate(weekStart, { day: "numeric", month: "long" })} · ${shown.length} people`}
        actions={
          <>
            <WeekNav path="/app/attendance" weekStart={weekStart} currentWeek={currentWeek} params={dept ? { dept } : {}} />
            <Button asChild variant="secondary">
              <a href={`/api/export/timesheet?${new URLSearchParams({ from: weekStart, to: weekEnd })}`}>
                <Download /> Export timesheet
              </a>
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2">
        <StatCard label="On-time arrivals" value={worked.length ? `${Math.round(((worked.length - late.length) / worked.length) * 100)}%` : "—"} icon={<Clock3 />} note={`${worked.length} shifts started`} tone="up" />
        <StatCard label="Late arrivals" value={late.length} icon={<AlarmClock />} note={late.length ? `avg ${Math.round(late.reduce((s, r) => s + r.late_minutes, 0) / late.length)} min` : "None this week"} tone={late.length ? "warn" : "muted"} />
        <StatCard label="Missing clock-outs" value={missing.length} icon={<TimerOff />} note={missing.length ? "Need a correction" : "All closed"} tone={missing.length ? "down" : "muted"} />
        <StatCard label="Overtime" value={hm(overtime)} icon={<CalendarClock />} note="Above daily goals" />
      </div>

      <div className="mt-5 mb-3 flex flex-wrap gap-2">
        <Link href={`/app/attendance?week=${weekStart}`} className={cn("rounded-full border px-3 py-1.5 text-xs", !dept ? "border-primary/40 bg-copper text-fg" : "border-border text-muted hover:text-fg")}>
          All departments
        </Link>
        {depts.map((d) => (
          <Link key={d} href={`/app/attendance?${new URLSearchParams({ week: weekStart, dept: d })}`} className={cn("rounded-full border px-3 py-1.5 text-xs", dept === d ? "border-primary/40 bg-copper text-fg" : "border-border text-muted hover:text-fg")}>
            {d}
          </Link>
        ))}
      </div>

      <div className="grid gap-5 2xl:grid-cols-[1fr_340px]">
        <Panel title="Weekly timesheet" subtitle="Hours worked per day · amber is under the daily goal" bodyClassName="-mx-5 -mb-5 overflow-x-auto">
          <table className="w-full min-w-[920px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted">
                <th scope="col" className="sticky left-0 bg-surface px-5 py-3 font-normal">Member</th>
                {days.map((d) => (
                  <th key={d} scope="col" className={cn("px-2 py-3 text-center font-normal", d === today && "text-primary")}>
                    {fmtDate(d, { weekday: "short", day: "numeric" })}
                  </th>
                ))}
                <th scope="col" className="px-5 py-3 text-right font-normal">Week</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((m) => {
                let total = 0;
                let goal = 0;
                return (
                  <tr key={m.user_id} className="border-b border-border/70 last:border-0">
                    <th scope="row" className="sticky left-0 bg-surface px-5 py-2.5 text-left font-normal">
                      <Link href={`/app/people/${m.user_id}`} className="flex items-center gap-2.5 hover:text-primary">
                        <Avatar name={m.name} src={m.avatar} size={28} />
                        <span className="truncate text-fg">{m.name}</span>
                      </Link>
                    </th>
                    {days.map((d) => {
                      const a = cell.get(`${m.user_id}|${d}`);
                      total += a?.work_seconds ?? 0;
                      goal += a?.goal_seconds ?? 0;
                      if (!a || (a.status === "off" && !a.work_seconds)) return <td key={d} className="px-2 py-2.5 text-center text-faint">·</td>;
                      if (a.status === "leave") return <td key={d} className="px-2 py-2.5 text-center"><Chip tone="violet" dot={false}>Leave</Chip></td>;
                      if (a.status === "absent") return <td key={d} className="px-2 py-2.5 text-center text-xs text-danger">Absent</td>;
                      const under = a.status === "complete" && a.goal_seconds > 0 && a.work_seconds < a.goal_seconds - 900;
                      return (
                        <td key={d} className="px-2 py-2.5 text-center whitespace-nowrap tabular">
                          <span className={cn(under ? "text-accent" : a.status === "missing_clock_out" ? "text-danger" : "text-fg")}>{hm(a.work_seconds, { short: true })}</span>
                          {a.status === "in_progress" ? <span className="ml-1 inline-block size-1.5 rounded-full bg-success align-middle" aria-label="In progress" /> : null}
                          {a.late_minutes > 0 ? <span className="ml-1 text-[11px] text-danger">late</span> : null}
                        </td>
                      );
                    })}
                    <td className="px-5 py-2.5">
                      <div className="flex items-center justify-end gap-3">
                        <span className="text-fg tabular whitespace-nowrap">{hm(total, { short: true })}</span>
                        <Progress value={total} max={goal || 1} className="w-20" label={`${m.name} week progress`} tone={goal && total > goal * 1.1 ? "amber" : "gradient"} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Panel>
        <div className="space-y-5">
          <Panel title="Exceptions" subtitle={`${exceptions.length} this week`}>
            {exceptions.length === 0 ? (
              <EmptyState title="Nothing to fix" description="No missing clock-outs or late starts." />
            ) : (
              <ul className="divide-y divide-border">
                {exceptions.slice(0, 8).map((e) => (
                  <li key={e.key} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm text-fg">{nameOf.get(e.user) ?? "Someone"}</p>
                      <p className="text-xs text-muted">{fmtDate(e.date, { weekday: "short", day: "numeric", month: "short" })}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Chip tone={e.tone}>{e.kind}</Chip>
                      <Button asChild variant="ghost" size="xs">
                        <Link href={e.kind === "Missing clock-out" ? "/app/approvals?tab=corrections" : `/app/people/${e.user}`}>Resolve</Link>
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          {todayData ? (
            <Panel title="Coverage today" subtitle="Clocked in vs scheduled">
              <AreaTrend data={todayData.coverage} x="label" y="clockedIn" yName="Clocked in" compare="scheduled" compareName="Scheduled" height={200} ariaLabel="Coverage today" />
            </Panel>
          ) : null}
        </div>
      </div>
    </>
  );
}
