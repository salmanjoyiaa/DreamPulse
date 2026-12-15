import type { Metadata } from "next";
import { addDays, dayBounds, hm, hhmm, localDate, startOfWeek } from "@dreampulse/core";
import { Chip, Panel, STATUS_TONE } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { WeekNav } from "@/components/week-nav";
import { assignedProjects } from "@/lib/data/me";
import { requireArea } from "@/lib/session";
import { TimesheetActions, RowCorrection } from "./timesheet-client";
import { CancelRequest } from "@/components/cancel-request";

export const metadata: Metadata = { title: "Timesheet" };

const STATUS_LABEL: Record<string, string> = {
  complete: "Complete",
  in_progress: "In progress",
  missing_clock_out: "Missing clock-out",
  absent: "Absent",
  leave: "Leave",
  off: "Day off",
};

export default async function TimesheetPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const { session, supabase, company } = await requireArea("me", "/me/timesheet");
  const tz = company.timezone;
  const today = localDate(Date.now(), tz);
  const currentWeek = startOfWeek(today);
  const sp = await searchParams;
  const weekStart = sp.week && /^\d{4}-\d{2}-\d{2}$/.test(sp.week) ? startOfWeek(sp.week) : currentWeek;
  const weekEnd = addDays(weekStart, 6);
  const C = company.company_id;
  const from = dayBounds(weekStart, tz).start.toISOString();
  const to = dayBounds(weekEnd, tz).end.toISOString();

  const [days, corrections, entries, projects] = await Promise.all([
    supabase.from("attendance_days").select("*").eq("company_id", C).eq("user_id", session.user_id).gte("work_date", weekStart).lte("work_date", weekEnd),
    supabase.from("time_corrections").select("*").eq("company_id", C).eq("user_id", session.user_id).order("created_at", { ascending: false }).limit(20),
    supabase.from("time_entries").select("id, kind, started_at, ended_at, project:projects(name)").eq("company_id", C).eq("user_id", session.user_id).gte("started_at", from).lt("started_at", to).order("started_at"),
    assignedProjects(supabase, company, session.user_id),
  ]);

  const byDate = new Map((days.data ?? []).map((d) => [d.work_date, d]));
  const rows = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(weekStart, i);
    return { date, day: byDate.get(date) ?? null };
  });
  const total = rows.reduce((s, r) => s + (r.day?.work_seconds ?? 0), 0);
  const goal = rows.reduce((s, r) => s + (r.day?.goal_seconds ?? 0), 0);
  const blocks = (entries.data ?? [])
    .filter((e) => e.kind === "work")
    .map((e) => ({
      id: e.id,
      date: localDate(Date.parse(e.started_at), tz),
      open: !e.ended_at,
      label: `${localDate(Date.parse(e.started_at), tz)} · ${hhmm(e.started_at, tz)}–${e.ended_at ? hhmm(e.ended_at, tz) : "open"} · ${e.project?.name ?? "Unassigned"}`,
    }));
  const fmtDay = (d: string) => new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));

  return (
    <>
      <PageHeader
        title="Timesheet"
        description={`${hm(total)} worked${goal ? ` of ${hm(goal)} scheduled` : ""} · times in ${tz}`}
        actions={
          <>
            <WeekNav path="/me/timesheet" weekStart={weekStart} currentWeek={currentWeek} />
            <TimesheetActions companyId={C} tz={tz} today={today} projects={projects.map((p) => ({ id: p.id, name: p.name }))} blocks={blocks} />
          </>
        }
      />
      <Panel bodyClassName="-mx-5 -mb-5 overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <caption className="sr-only">Your attendance for the week starting {weekStart}</caption>
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted">
              <th scope="col" className="px-5 py-3 font-normal">Day</th>
              <th scope="col" className="px-3 py-3 font-normal">In</th>
              <th scope="col" className="px-3 py-3 font-normal">Out</th>
              <th scope="col" className="px-3 py-3 text-right font-normal">Worked</th>
              <th scope="col" className="px-3 py-3 text-right font-normal">Logged</th>
              <th scope="col" className="px-3 py-3 text-right font-normal">Breaks</th>
              <th scope="col" className="px-3 py-3 font-normal">Status</th>
              <th scope="col" className="px-5 py-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ date, day }) => (
              <tr key={date} className={`border-b border-border/70 last:border-0 ${date === today ? "bg-copper/20" : ""}`}>
                <th scope="row" className="px-5 py-4 text-left font-medium text-fg">
                  {fmtDay(date)}
                  {date === today ? <span className="ml-2 text-xs font-normal text-primary">Today</span> : null}
                </th>
                <td className="px-3 py-4 text-muted tabular">
                  {day?.first_in ? hhmm(day.first_in, tz) : "—"}
                  {day && day.late_minutes > 0 ? <span className="ml-1.5 text-xs text-danger">+{day.late_minutes}m late</span> : null}
                </td>
                <td className="px-3 py-4 text-muted tabular">{day?.last_out ? hhmm(day.last_out, tz) : day?.first_in ? "—" : ""}</td>
                <td className="px-3 py-4 text-right text-fg tabular">{day ? hm(day.work_seconds) : "—"}</td>
                <td className="px-3 py-4 text-right text-muted tabular">{day ? hm(day.logged_seconds) : "—"}</td>
                <td className="px-3 py-4 text-right text-muted tabular">{day ? hm(day.break_seconds) : "—"}</td>
                <td className="px-3 py-4">{day ? <Chip tone={STATUS_TONE[day.status] ?? "neutral"}>{STATUS_LABEL[day.status] ?? day.status}</Chip> : <span className="text-faint">No record</span>}</td>
                <td className="px-5 py-4 text-right">
                  {date <= today ? (
                    <RowCorrection
                      companyId={C}
                      tz={tz}
                      date={date}
                      kind={day?.status === "missing_clock_out" ? "missing_clock_out" : "add_time"}
                      projects={projects.map((p) => ({ id: p.id, name: p.name }))}
                      blocks={blocks.filter((b) => b.date === date)}
                    />
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-border">
              <th scope="row" className="px-5 py-4 text-left text-xs font-normal text-muted">Week total</th>
              <td colSpan={2} />
              <td className="px-3 py-4 text-right font-medium text-fg tabular">{hm(total)}</td>
              <td className="px-3 py-4 text-right text-muted tabular">{hm(rows.reduce((s, r) => s + (r.day?.logged_seconds ?? 0), 0))}</td>
              <td className="px-3 py-4 text-right text-muted tabular">{hm(rows.reduce((s, r) => s + (r.day?.break_seconds ?? 0), 0))}</td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </Panel>

      <Panel title="Your corrections" subtitle="Requests to change tracked time" className="mt-5">
        {(corrections.data ?? []).length === 0 ? (
          <p className="text-sm text-muted">No corrections requested.</p>
        ) : (
          <ul className="divide-y divide-border">
            {(corrections.data ?? []).map((c) => (
              <li key={c.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm text-fg">
                    {c.kind.replace(/_/g, " ").replace(/^./, (x) => x.toUpperCase())} · {c.work_date}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-muted">{c.reason}</p>
                  {c.review_note ? <p className="mt-0.5 text-xs text-muted">Admin: {c.review_note}</p> : null}
                </div>
                <div className="flex items-center gap-2">
                  <Chip tone={STATUS_TONE[c.status] ?? "neutral"}>{c.status[0]!.toUpperCase() + c.status.slice(1)}</Chip>
                  {c.status === "pending" ? <CancelRequest table="time_corrections" id={c.id} /> : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
