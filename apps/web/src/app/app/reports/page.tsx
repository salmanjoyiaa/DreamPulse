import type { Metadata } from "next";
import Link from "next/link";
import { Download, FileSpreadsheet } from "lucide-react";
import { addDays, hm, localDate, startOfWeek } from "@dreampulse/core";
import { Avatar, Button, Panel, StatCard, cn } from "@dreampulse/ui";
import { DayBars } from "@dreampulse/ui/charts";
import { PageHeader } from "@/components/page-header";
import { SegmentedLinks } from "@/components/segmented-links";
import { loadMembers } from "@/lib/data/admin";
import { fmtDate } from "@/lib/labels";
import { requireArea } from "@/lib/session";

export const metadata: Metadata = { title: "Reports" };

function rangeFor(key: string, today: string): { from: string; to: string; label: string } {
  const week = startOfWeek(today);
  const month = `${today.slice(0, 7)}-01`;
  const [y, m] = today.split("-").map(Number) as [number, number];
  const prevMonth = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 10);
  switch (key) {
    case "last-week":
      return { from: addDays(week, -7), to: addDays(week, -1), label: "Last week" };
    case "month":
      return { from: month, to: today, label: "This month" };
    case "last-month":
      return { from: prevMonth, to: addDays(month, -1), label: "Last month" };
    default:
      return { from: week, to: today, label: "This week" };
  }
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { supabase, company } = await requireArea("app", "/app/reports");
  const key = (await searchParams).range ?? "week";
  const C = company.company_id;
  const today = localDate(Date.now(), company.timezone);
  const { from, to, label } = rangeFor(key, today);
  const [members, summary, daily] = await Promise.all([
    loadMembers(supabase, C),
    supabase.rpc("attendance_summary", { p_company: C, p_from: from, p_to: to }),
    supabase.rpc("attendance_daily", { p_company: C, p_from: from, p_to: to }),
  ]);
  const rows = summary.data ?? [];
  const nameOf = new Map(members.map((m) => [m.user_id, m]));
  const sum = (k: "work_seconds" | "goal_seconds" | "late_days" | "missing_clock_outs" | "leave_days" | "days_worked") => rows.reduce((s, r) => s + Number(r[k] ?? 0), 0);
  const worked = sum("work_seconds");
  const goal = sum("goal_seconds");
  const series = (daily.data ?? []).map((d) => ({ label: fmtDate(d.work_date, { day: "numeric", month: "short" }), hours: Math.round(Number(d.work_seconds) / 360) / 10, goal: Math.round(Number(d.goal_seconds) / 360) / 10 }));
  const qs = new URLSearchParams({ from, to }).toString();
  const sorted = [...rows].filter((r) => nameOf.has(r.user_id)).sort((a, b) => nameOf.get(a.user_id)!.name.localeCompare(nameOf.get(b.user_id)!.name));

  return (
    <>
      <PageHeader title="Reports" description={`${label} · ${fmtDate(from, { day: "numeric", month: "short" })} – ${fmtDate(to, { day: "numeric", month: "short", year: "numeric" })}`} />
      <SegmentedLinks
        label="Period"
        active={key === "last-week" || key === "month" || key === "last-month" ? key : "week"}
        className="mb-5"
        items={[
          { value: "week", label: "This week", href: "/app/reports" },
          { value: "last-week", label: "Last week", href: "/app/reports?range=last-week" },
          { value: "month", label: "This month", href: "/app/reports?range=month" },
          { value: "last-month", label: "Last month", href: "/app/reports?range=last-month" },
        ]}
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2">
        <StatCard label="Hours worked" value={hm(worked, { short: true })} note={goal ? `${Math.round((worked / goal) * 100)}% of scheduled` : "No schedule"} />
        <StatCard label="Shifts worked" value={sum("days_worked")} note={`${members.length} people`} />
        <StatCard label="Late starts" value={sum("late_days")} tone={sum("late_days") ? "warn" : "muted"} note="Shifts started late" />
        <StatCard label="Leave days" value={sum("leave_days")} note={`${sum("missing_clock_outs")} missing clock-outs`} />
      </div>
      <div className="mt-5 grid gap-5 2xl:grid-cols-[1.4fr_1fr]">
        <Panel title="Hours per day" subtitle="Worked against scheduled" action={<span className="hidden items-center gap-4 text-xs text-muted sm:flex"><span className="flex items-center gap-1.5"><span className="size-2 rounded-[2px] bg-[#F0643A]" />Worked</span><span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-[#d4d4d8]" />Scheduled</span></span>}>
          {series.length ? <DayBars data={series} ariaLabel="Hours worked per day against scheduled hours" /> : <p className="text-sm text-muted">No days in this period yet.</p>}
        </Panel>
        <Panel title="Downloads" subtitle="CSV, opens in Excel, Numbers and Google Sheets">
          <ul className="divide-y divide-border">
            {[
              { kind: "timesheet", title: "Timesheet", note: "One row per person per day" },
              { kind: "summary", title: "Attendance summary", note: "Totals per person, for payroll" },
              { kind: "projects", title: "Project hours", note: "Hours per project and person" },
              { kind: "leave", title: "Leave register", note: "Every request: decision, paid or unpaid, emergencies, reviewer" },
              { kind: "leave_summary", title: "Leave summary", note: "Per person and type: paid, unpaid, pending, declined days" },
              { kind: "apps", title: "Apps used", note: "Hours per person per app, with work category" },
              { kind: "sites", title: "Websites visited", note: "Hours per person per domain (never full URLs)" },
            ].map((r) => (
              <li key={r.kind} className="flex items-center justify-between gap-3 py-3">
                <span className="flex items-center gap-3">
                  <FileSpreadsheet className="size-5 text-muted" aria-hidden="true" />
                  <span>
                    <span className="block text-sm text-fg">{r.title}</span>
                    <span className="block text-xs text-muted">{r.note}</span>
                  </span>
                </span>
                <Button asChild variant="secondary" size="sm">
                  <a href={`/api/export/${r.kind}?${qs}`} download>
                    <Download /> CSV
                  </a>
                </Button>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-faint">Each download is recorded in the audit log.</p>
        </Panel>
      </div>
      <Panel title="By person" className="mt-5" bodyClassName="-mx-5 -mb-5 overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted">
              <th scope="col" className="px-5 py-3 font-normal">Person</th>
              <th scope="col" className="px-3 py-3 text-right font-normal">Days</th>
              <th scope="col" className="px-3 py-3 text-right font-normal">Worked</th>
              <th scope="col" className="px-3 py-3 text-right font-normal">Scheduled</th>
              <th scope="col" className="px-3 py-3 text-right font-normal">Late</th>
              <th scope="col" className="px-3 py-3 text-right font-normal">Leave</th>
              <th scope="col" className="px-5 py-3 text-right font-normal">Missing clock-outs</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => {
              const m = nameOf.get(r.user_id)!;
              const under = Number(r.goal_seconds) > 0 && Number(r.work_seconds) < Number(r.goal_seconds) * 0.9;
              return (
                <tr key={r.user_id} className="border-b border-border/70 last:border-0">
                  <td className="px-5 py-2.5">
                    <Link href={`/app/people/${r.user_id}`} className="flex items-center gap-2.5 hover:text-primary">
                      <Avatar name={m.name} src={m.avatar} size={26} />
                      <span className="text-fg">{m.name}</span>
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular text-muted">{r.days_worked}</td>
                  <td className={cn("px-3 py-2.5 text-right tabular", under ? "text-accent" : "text-fg")}>{hm(Number(r.work_seconds), { short: true })}</td>
                  <td className="px-3 py-2.5 text-right tabular text-muted">{hm(Number(r.goal_seconds), { short: true })}</td>
                  <td className="px-3 py-2.5 text-right tabular text-muted">{Number(r.late_days) ? `${r.late_days} · ${r.late_minutes}m` : "—"}</td>
                  <td className="px-3 py-2.5 text-right tabular text-muted">{Number(r.leave_days) || "—"}</td>
                  <td className={cn("px-6 py-2.5 text-right tabular", Number(r.missing_clock_outs) ? "text-danger" : "text-muted")}>{Number(r.missing_clock_outs) || "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Panel>
    </>
  );
}
