import type { PulseRow } from "../_lib/pulse-types";

const statusColor: Record<PulseRow["status"], string> = {
  working: "text-green-400",
  on_break: "text-amber-300",
  auto_break: "text-orange-300",
  offline: "text-zinc-400",
};

export function PulseTable({ rows }: { rows: PulseRow[] }) {
  return (
    <div className="rounded-sm border border-white/15 bg-[color:var(--panel)]">
      <div className="grid grid-cols-4 border-b border-white/10 p-3 text-xs uppercase tracking-wide text-[color:var(--muted)]">
        <span>Member</span>
        <span>Status</span>
        <span>Project</span>
        <span>Net today</span>
      </div>
      {rows.map((row) => (
        <div key={row.id} className="grid grid-cols-4 border-b border-white/5 p-3 text-sm transition hover:bg-white/5">
          <span>{row.name}</span>
          <span className={statusColor[row.status]}>{row.status.replace("_", " ")}</span>
          <span className="text-[color:var(--muted)]">{row.project}</span>
          <span>{row.netToday}</span>
        </div>
      ))}
    </div>
  );
}
