"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { EmptyState, SkeletonBlock } from "../../_components/empty-state";
import { StatusBadge } from "../../_components/status-badge";
import { adminNav } from "../../_lib/nav-groups";

type Device = {
  id: string;
  memberName: string;
  deviceAlias: string;
  osName?: string | null;
  appVersion?: string | null;
  approved: boolean;
  lastSeenAt?: string | null;
  status: string;
};

type StatusFilter = "all" | "enrolling" | "healthy" | "stale";

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg border px-2.5 py-1 text-xs transition-colors duration-150 ${
        active
          ? "border-[color:var(--pulse)] bg-[color:var(--pulse)]/10 text-[color:var(--text)]"
          : "border-[color:var(--line)] text-[color:var(--muted)] hover:border-[color:var(--muted)]"
      }`}
    >
      {children}
    </button>
  );
}

function deviceBadge(d: Device) {
  if (!d.approved || d.status === "enrolling") {
    return { status: "pending", label: "Awaiting approval" };
  }
  if (d.status === "healthy") return { status: "active", label: "Healthy" };
  if (d.status === "stale") return { status: "inactive", label: "Stale" };
  return { status: d.status, label: d.status.replaceAll("_", " ") };
}

export default function AdminDevicesPage() {
  const [items, setItems] = useState<Device[]>([]);
  const [summary, setSummary] = useState({ enrolled: 0, stale: 0, awaiting: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [profile, setProfile] = useState({ name: "Org admin", role: "Admin" });
  const [workspace, setWorkspace] = useState("Organization");

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    else setRefreshing(true);
    const [meRes, res] = await Promise.all([fetch("/api/me"), fetch("/api/admin/devices")]);
    if (meRes.ok) {
      const me = await meRes.json();
      setProfile({
        name: me.profile?.full_name || me.user?.email || "Org admin",
        role: `${me.role || "admin"}`,
      });
      setWorkspace(me.organization?.name || "Organization");
    }
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to load devices");
    } else {
      setItems(data.items || []);
      setSummary(data.summary || { enrolled: 0, stale: 0, awaiting: 0 });
      setError(null);
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((d) => {
      if (statusFilter !== "all") {
        const key = !d.approved ? "enrolling" : d.status;
        if (key !== statusFilter) return false;
      }
      if (!q) return true;
      return `${d.memberName} ${d.deviceAlias}`.toLowerCase().includes(q);
    });
  }, [items, search, statusFilter]);

  async function setApproved(id: string, approved: boolean) {
    setBusyId(id);
    const res = await fetch("/api/admin/devices", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, approved }),
    });
    setBusyId(null);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Update failed");
      return;
    }
    await load({ silent: true });
  }

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace={workspace}
      breadcrumb="Admin / Devices"
      planBadge="Admin"
      profile={profile}
      groups={adminNav("devices")}
      role={profile.role}
      actions={
        <button
          type="button"
          className="btn-ghost text-sm disabled:opacity-50"
          disabled={refreshing}
          onClick={() => void load({ silent: true })}
        >
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      }
    >
      {error ? <p className="mb-4 text-sm text-[color:var(--red)]">{error}</p> : null}
      <div className="mb-6">
        <h1 className="page-title">Devices</h1>
        <p className="page-subtitle">
          {summary.enrolled} enrolled · {summary.stale} stale · {summary.awaiting} awaiting approval
        </p>
      </div>
      <section className="panel overflow-hidden">
        <div className="space-y-3 border-b border-[color:var(--line)] px-5 py-3.5">
          <input
            className="dp-input"
            placeholder="Search member or device alias…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="flex flex-wrap gap-1.5">
            <FilterChip active={statusFilter === "all"} onClick={() => setStatusFilter("all")}>
              All
            </FilterChip>
            <FilterChip active={statusFilter === "enrolling"} onClick={() => setStatusFilter("enrolling")}>
              Awaiting ({summary.awaiting})
            </FilterChip>
            <FilterChip active={statusFilter === "healthy"} onClick={() => setStatusFilter("healthy")}>
              Healthy
            </FilterChip>
            <FilterChip active={statusFilter === "stale"} onClick={() => setStatusFilter("stale")}>
              Stale ({summary.stale})
            </FilterChip>
          </div>
        </div>
        {loading ? (
          <div className="space-y-2 p-5">
            <SkeletonBlock className="h-10" />
            <SkeletonBlock className="h-10" />
            <SkeletonBlock className="h-10" />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            title="No devices enrolled"
            description="Employees enroll when the desktop tracker starts on an approved machine."
          />
        ) : filtered.length === 0 ? (
          <EmptyState title="No matches" description="Try a different search or status filter." />
        ) : (
          <div className="overflow-x-auto">
            <table className="dp-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Device</th>
                  <th>System</th>
                  <th>App</th>
                  <th>Heartbeat</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((d) => {
                  const badge = deviceBadge(d);
                  return (
                    <tr key={d.id}>
                      <td>{d.memberName}</td>
                      <td>{d.deviceAlias}</td>
                      <td>{d.osName || "—"}</td>
                      <td>{d.appVersion || "—"}</td>
                      <td className="text-[color:var(--muted)]">
                        {d.lastSeenAt ? new Date(d.lastSeenAt).toLocaleString() : "—"}
                      </td>
                      <td>
                        <StatusBadge status={badge.status} label={badge.label} />
                      </td>
                      <td className="text-right">
                        {d.approved ? (
                          <button
                            type="button"
                            className="btn-ghost text-xs"
                            disabled={busyId === d.id}
                            onClick={() => void setApproved(d.id, false)}
                          >
                            Revoke
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn-primary text-xs"
                            disabled={busyId === d.id}
                            onClick={() => void setApproved(d.id, true)}
                          >
                            Approve
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </DashboardShell>
  );
}