import type { PulseRow } from "../_lib/pulse-types";
import { EmptyState } from "./empty-state";
import { StatusBadge } from "./status-badge";

export function PulseTable({ rows }: { rows: PulseRow[] }) {
  if (!rows.length) {
    return <EmptyState title="No live members" description="Roster updates when teammates clock in." />;
  }

  return (
    <div className="overflow-x-auto">
      <table className="dp-table">
        <thead>
          <tr>
            <th>Member</th>
            <th>Status</th>
            <th>Project</th>
            <th>Net today</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td className="font-medium">{row.name}</td>
              <td>
                <StatusBadge status={row.status} />
              </td>
              <td className="text-[color:var(--muted)]">{row.project || "—"}</td>
              <td className="tabular">{row.netToday}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
