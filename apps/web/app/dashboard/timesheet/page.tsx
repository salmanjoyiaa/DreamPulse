import { AppShell } from "../../_components/app-shell";

const rows = [
  { day: "Mon", worked: "7h 24m", logged: "6h 58m", breaks: "36m", status: "approved" },
  { day: "Tue", worked: "7h 55m", logged: "7h 20m", breaks: "32m", status: "approved" },
  { day: "Wed", worked: "6h 50m", logged: "6h 10m", breaks: "41m", status: "pending review" },
  { day: "Thu", worked: "7h 38m", logged: "7h 00m", breaks: "38m", status: "approved" },
  { day: "Fri", worked: "5h 42m", logged: "4h 54m", breaks: "38m", status: "open" },
];

export default function TimesheetPage() {
  return (
    <AppShell title="Timesheet" subtitle="Day-level verified and pending attendance records">
      <section className="mt-6 rounded-sm border border-white/15 bg-[color:var(--panel)]">
        <div className="grid grid-cols-5 border-b border-white/10 p-3 text-xs uppercase tracking-wide text-[color:var(--muted)]">
          <span>Day</span>
          <span>Worked</span>
          <span>Project logged</span>
          <span>Breaks</span>
          <span>Status</span>
        </div>
        {rows.map((row) => (
          <div key={row.day} className="grid grid-cols-5 border-b border-white/5 p-3 text-sm hover:bg-white/5">
            <span>{row.day}</span>
            <span>{row.worked}</span>
            <span>{row.logged}</span>
            <span>{row.breaks}</span>
            <span className="text-[color:var(--muted)]">{row.status}</span>
          </div>
        ))}
      </section>
    </AppShell>
  );
}
