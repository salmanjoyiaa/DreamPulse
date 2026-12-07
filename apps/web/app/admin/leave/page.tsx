"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { EmptyState, SkeletonBlock } from "../../_components/empty-state";
import { StatusBadge } from "../../_components/status-badge";
import { adminNav } from "../../_lib/nav-groups";

type LeaveRow = {
  id: string;
  memberName?: string;
  leaveType?: string;
  paid?: boolean;
  startsOn: string;
  endsOn: string;
  reason?: string;
  status: string;
  createdAt?: string;
};

type StatusTab = "pending" | "approved" | "rejected";

const TABS: { id: StatusTab; label: string }[] = [
  { id: "pending", label: "Pending" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
];

function tabClass(active: boolean) {
  return active
    ? "btn-ghost border-[color:var(--pulse)] bg-[color:var(--pulse)]/10 text-sm"
    : "btn-ghost text-sm";
}

function matchesTab(status: string, tab: StatusTab) {
  if (tab === "pending") return status === "pending" || status === "open";
  return status === tab;
}

export default function AdminLeavePage() {
  const [items, setItems] = useState<LeaveRow[]>([]);
  const [tab, setTab] = useState<StatusTab>("pending");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [profile, setProfile] = useState({ name: "Org admin", role: "Admin" });
  const [workspace, setWorkspace] = useState("Organization");

  const pendingCount = useMemo(
    () => items.filter((i) => i.status === "pending" || i.status === "open").length,
    [items],
  );

  const visible = useMemo(() => items.filter((i) => matchesTab(i.status, tab)), [items, tab]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [meRes, leaveRes] = await Promise.all([fetch("/api/me"), fetch("/api/admin/leave")]);
    if (meRes.ok) {
      const me = await meRes.json();
      setProfile({
        name: me.profile?.full_name || me.user?.email || "Org admin",
        role: `${me.role || "admin"}`,
      });
      setWorkspace(me.organization?.name || "Organization");
    }
    const data = await leaveRes.json();
    if (!leaveRes.ok) {
      setError(data.error || "Unable to load leave");
      setItems([]);
      setLoading(false);
      return;
    }
    setItems(data.items || data.requests || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function decide(id: string, status: "approved" | "rejected") {
    setBusyId(id);
    setError(null);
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
      workspace={workspace}
      breadcrumb="Operations / Leave"
      planBadge="Admin"
      profile={profile}
      groups={adminNav("leave", {
        leave: pendingCount > 0 ? String(pendingCount) : undefined,
      })}
      role={profile.role}
      actions={
        <button type="button" className="btn-ghost text-sm" disabled={loading} onClick={() => void load()}>
          Refresh
        </button>
      }
    >
      {error ? <p className="mb-4 text-sm text-[color:var(--red)]">{error}</p> : null}
      <div className="mb-6">
        <h1 className="page-title">Leave requests</h1>
        <p className="page-subtitle">Approve or reject time-off requests from your workforce.</p>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => {
          const count = items.filter((i) => matchesTab(i.status, t.id)).length;
          return (
            <button
              key={t.id}
              type="button"
              className={tabClass(tab === t.id)}
              onClick={() => setTab(t.id)}
            >
              {t.label}
              {count > 0 ? ` (${count})` : ""}
            </button>
          );
        })}
      </div>

      <section className="panel overflow-hidden">
        {loading ? (
          <div className="space-y-2 p-4">
            <SkeletonBlock className="h-10" />
            <SkeletonBlock className="h-10" />
            <SkeletonBlock className="h-10" />
          </div>
        ) : visible.length === 0 ? (
          <EmptyState
            title="No leave requests"
            description={
              tab === "pending"
                ? "Nothing awaiting approval right now."
                : `No ${tab} requests to show.`
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="dp-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Type</th>
                  <th>Dates</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.id}>
                    <td className="font-medium">{row.memberName || "—"}</td>
                    <td>
                      {row.leaveType || "Leave"}
                      {row.paid === false ? (
                        <span className="ml-1 text-xs text-[color:var(--muted)]">(unpaid)</span>
                      ) : row.paid === true ? (
                        <span className="ml-1 text-xs text-[color:var(--muted)]">(paid)</span>
                      ) : null}
                    </td>
                    <td className="tabular">
                      {row.startsOn} → {row.endsOn}
                    </td>
                    <td className="max-w-xs truncate text-[color:var(--muted)]" title={row.reason || ""}>
                      {row.reason || "—"}
                    </td>
                    <td>
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="text-right">
                      {row.status === "pending" || row.status === "open" ? (
                        <div className="flex justify-end gap-2">
                          <button
                            disabled={busyId === row.id}
                            className="btn-primary text-xs disabled:opacity-50"
                            type="button"
                            onClick={() => void decide(row.id, "approved")}
                          >
                            Approve
                          </button>
                          <button
                            disabled={busyId === row.id}
                            className="btn-ghost text-xs disabled:opacity-50"
                            type="button"
                            onClick={() => void decide(row.id, "rejected")}
                          >
                            Reject
                          </button>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </DashboardShell>
  );
}