"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { adminNav } from "../../_lib/nav-groups";

type LeaveRow = {
  id: string;
  memberName?: string;
  leaveType?: string;
  startsOn: string;
  endsOn: string;
  reason?: string;
  status: string;
};

export default function AdminLeavePage() {
  const [items, setItems] = useState<LeaveRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/admin/leave");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to load leave");
      return;
    }
    setItems(data.items || data.requests || []);
    setError(null);
  }

  useEffect(() => {
    void load();
  }, []);

  async function decide(id: string, status: "approved" | "rejected") {
    setBusyId(id);
    const res = await fetch("/api/admin/leave", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    setBusyId(null);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Update failed");
      return;
    }
    await load();
  }

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Organization"
      breadcrumb="Operations / Leave"
      planBadge="Admin"
      profile={{ name: "Org admin", role: "Admin" }}
      groups={adminNav("leave")}
    >
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <section className="panel overflow-hidden">
        <div className="border-b border-[color:var(--line)] px-5 py-4">
          <h1 className="text-lg font-semibold">Leave requests</h1>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="bg-white/[0.03] text-[color:var(--muted)]">
            <tr>
              <th className="px-5 py-3 font-medium">Member</th>
              <th className="px-5 py-3 font-medium">Type</th>
              <th className="px-5 py-3 font-medium">Dates</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {items.map((row) => (
              <tr key={row.id} className="border-t border-[color:var(--line)]">
                <td className="px-5 py-3">{row.memberName || "—"}</td>
                <td className="px-5 py-3">{row.leaveType || "Leave"}</td>
                <td className="px-5 py-3">
                  {row.startsOn} → {row.endsOn}
                </td>
                <td className="px-5 py-3 capitalize">{row.status}</td>
                <td className="px-5 py-3 text-right">
                  {row.status === "pending" || row.status === "open" ? (
                    <div className="flex justify-end gap-2">
                      <button
                        disabled={busyId === row.id}
                        className="btn-primary text-xs disabled:opacity-50"
                        onClick={() => decide(row.id, "approved")}
                      >
                        Approve
                      </button>
                      <button
                        disabled={busyId === row.id}
                        className="btn-ghost text-xs disabled:opacity-50"
                        onClick={() => decide(row.id, "rejected")}
                      >
                        Reject
                      </button>
                    </div>
                  ) : null}
                </td>
              </tr>
            ))}
            {items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-[color:var(--muted)]">
                  No leave requests yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </DashboardShell>
  );
}
