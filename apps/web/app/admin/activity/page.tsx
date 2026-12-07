"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { EmptyState, SkeletonBlock } from "../../_components/empty-state";
import { StatusBadge } from "../../_components/status-badge";
import { AppSiteIcon } from "../../_lib/app-icons";
import { adminNav } from "../../_lib/nav-groups";

type ActivityItem = { kind: string; label: string; seconds: number };
type ActivityRow = {
  id: string;
  membership_id: string;
  kind: string;
  label: string;
  seconds: number;
};
type LiveRow = {
  membershipId?: string;
  fullName?: string;
  name?: string;
  liveStatus?: string;
  status?: string;
};

function fmtHours(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

function aggregateByLabel(rows: ActivityRow[], kind: "app" | "site", membershipId?: string): ActivityItem[] {
  const byLabel = new Map<string, number>();
  for (const row of rows) {
    if (row.kind !== kind) continue;
    if (membershipId && row.membership_id !== membershipId) continue;
    byLabel.set(row.label, (byLabel.get(row.label) || 0) + (row.seconds || 0));
  }
  return [...byLabel.entries()]
    .map(([label, seconds]) => ({ kind, label, seconds }))
    .sort((a, b) => b.seconds - a.seconds)
    .slice(0, 12);
}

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

export default function AdminActivityPage() {
  const [rawApps, setRawApps] = useState<ActivityItem[]>([]);
  const [rawSites, setRawSites] = useState<ActivityItem[]>([]);
  const [activityRows, setActivityRows] = useState<ActivityRow[]>([]);
  const [live, setLive] = useState<LiveRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [day, setDay] = useState("");
  const [memberFilter, setMemberFilter] = useState("all");
  const [deleteBusyId, setDeleteBusyId] = useState<string | null>(null);

  useEffect(() => {
    setDay(new Date().toISOString().slice(0, 10));
  }, []);

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!day) return;
      if (!opts?.silent) setLoading(true);
      else setRefreshing(true);
      const [actRes, empRes] = await Promise.all([
        fetch(`/api/admin/activity?day=${day}`),
        fetch("/api/admin/employees"),
      ]);
      const act = await actRes.json();
      const emp = await empRes.json();
      if (!actRes.ok) {
        setError(act.error || "Unable to load activity");
        setLoading(false);
        setRefreshing(false);
        return;
      }
      setRawApps(act.apps || []);
      setRawSites(act.sites || []);
      setActivityRows(act.rows || []);
      if (empRes.ok) {
        setLive(
          (emp.employees || []).map((e: LiveRow & { membershipId: string; fullName: string }) => ({
            membershipId: e.membershipId,
            fullName: e.fullName || e.name,
            liveStatus: e.liveStatus,
          })),
        );
      }
      setError(null);
      setLoading(false);
      setRefreshing(false);
    },
    [day],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const memberOptions = useMemo(() => {
    const ids = new Set<string>();
    for (const row of activityRows) {
      if (row.membership_id) ids.add(row.membership_id);
    }
    const names = new Map<string, string>();
    for (const r of live) {
      if (r.membershipId) names.set(r.membershipId, r.fullName || r.name || r.membershipId);
    }
    return [...ids].map((id) => ({ id, name: names.get(id) || id.slice(0, 8) })).sort((a, b) => a.name.localeCompare(b.name));
  }, [activityRows, live]);

  const apps = useMemo(() => {
    if (memberFilter === "all") return rawApps;
    return aggregateByLabel(activityRows, "app", memberFilter);
  }, [memberFilter, rawApps, activityRows]);

  const sites = useMemo(() => {
    if (memberFilter === "all") return rawSites;
    return aggregateByLabel(activityRows, "site", memberFilter);
  }, [memberFilter, rawSites, activityRows]);

  const maxApp = Math.max(1, ...apps.map((a) => a.seconds));

  const detailRows = useMemo(() => {
    let rows = activityRows;
    if (memberFilter !== "all") rows = rows.filter((r) => r.membership_id === memberFilter);
    return [...rows].sort((a, b) => (b.seconds || 0) - (a.seconds || 0));
  }, [activityRows, memberFilter]);

  const memberName = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of live) {
      if (r.membershipId) map.set(r.membershipId, r.fullName || r.name || r.membershipId);
    }
    return (id: string) => map.get(id) || id.slice(0, 8);
  }, [live]);

  async function onDeleteRow(row: ActivityRow) {
    if (!window.confirm(`Delete activity bucket "${row.label}" (${row.kind})?`)) return;
    setDeleteBusyId(row.id);
    const res = await fetch(`/api/admin/activity?id=${encodeURIComponent(row.id)}`, {
      method: "DELETE",
    });
    setDeleteBusyId(null);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Delete failed");
      return;
    }
    await load({ silent: true });
  }

  function exportCsv() {
    const esc = (v: string | number) => `"${String(v).replaceAll('"', '""')}"`;
    const header = "Type,Label,Seconds,Hours\n";
    const lines = [
      ...apps.map((a) => [esc("app"), esc(a.label), esc(a.seconds), esc(fmtHours(a.seconds))].join(",")),
      ...sites.map((s) => [esc("site"), esc(s.label), esc(s.seconds), esc(fmtHours(s.seconds))].join(",")),
    ].join("\n");
    const blob = new Blob([header + lines], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `activity-${day}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Organization"
      breadcrumb="Work / Activity"
      planBadge="Admin"
      profile={{ name: "Org admin", role: "Admin" }}
      groups={adminNav("activity")}
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn-ghost text-sm disabled:opacity-50"
            disabled={refreshing || loading}
            onClick={() => void load({ silent: true })}
          >
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
          <button type="button" className="btn-ghost text-sm" onClick={exportCsv} disabled={loading}>
            Export CSV
          </button>
          <Link href="/admin/screenshots" className="btn-ghost text-sm">
            Screenshots
          </Link>
        </div>
      }
    >
      {error ? <p className="mb-4 text-sm text-[color:var(--red)]">{error}</p> : null}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Activity</h1>
          <p className="page-subtitle">Aggregated app and site time while employees are clocked in.</p>
        </div>
        <input type="date" className="dp-input w-auto" value={day} onChange={(e) => setDay(e.target.value)} />
      </div>

      {memberOptions.length > 0 ? (
        <div className="mb-4 flex flex-wrap gap-1.5">
          <FilterChip active={memberFilter === "all"} onClick={() => setMemberFilter("all")}>
            All members
          </FilterChip>
          {memberOptions.map((m) => (
            <FilterChip key={m.id} active={memberFilter === m.id} onClick={() => setMemberFilter(m.id)}>
              {m.name}
            </FilterChip>
          ))}
        </div>
      ) : null}

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <SkeletonBlock className="h-64" />
          <SkeletonBlock className="h-64" />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="panel p-5">
            <h2 className="section-title">Applications (clocked-in)</h2>
            <p className="mt-1 text-xs text-[color:var(--muted)]">
              Aggregated from desktop foreground process while working. Requires policy track_applications.
            </p>
            <ul className="mt-4 space-y-3">
              {apps.map((a) => (
                <li key={a.label}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      <AppSiteIcon label={a.label} kind="app" size={22} />
                      <span className="truncate">{a.label}</span>
                    </span>
                    <span className="shrink-0 tabular text-[color:var(--muted)]">{fmtHours(a.seconds)}</span>
                  </div>
                  <div className="h-1.5 rounded bg-white/10">
                    <div
                      className="h-1.5 rounded bg-[color:var(--pulse)]"
                      style={{ width: `${Math.round((a.seconds / maxApp) * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
              {apps.length === 0 ? (
                <EmptyState title="No application time" description="No tracked app usage for this day and filter." />
              ) : null}
            </ul>
          </section>
          <section className="panel p-5">
            <h2 className="section-title">Sites (from browser titles)</h2>
            <p className="mt-1 text-xs text-[color:var(--muted)]">
              Host or page title inferred from browser window titles when track_websites is on. Not a keylogger.
            </p>
            <ul className="mt-4 space-y-2 text-sm">
              {sites.map((s) => (
                <li key={s.label} className="flex items-center justify-between gap-2 border-b border-[color:var(--line)] py-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <AppSiteIcon label={s.label} kind="site" size={22} />
                    <span className="truncate">{s.label}</span>
                  </span>
                  <span className="shrink-0 tabular text-[color:var(--muted)]">{fmtHours(s.seconds)}</span>
                </li>
              ))}
              {sites.length === 0 ? (
                <li>
                  <EmptyState title="No site time" description="No tracked site usage for this day and filter." />
                </li>
              ) : null}
            </ul>
          </section>
        </div>
      )}
      <section className="panel mt-4 overflow-hidden">
        <div className="section-head border-b border-[color:var(--line)] px-5 py-4">
          <h2 className="section-title">Activity buckets</h2>
          <p className="mt-1 text-xs text-[color:var(--muted)]">
            Raw rows for {day}. Deleting removes aggregated time for that member, kind, and label.
          </p>
        </div>
        {loading ? (
          <div className="space-y-2 p-5">
            <SkeletonBlock className="h-10" />
          </div>
        ) : detailRows.length === 0 ? (
          <EmptyState title="No buckets" description="No activity rows for this day and filter." />
        ) : (
          <div className="overflow-x-auto">
            <table className="dp-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Kind</th>
                  <th>Label</th>
                  <th>Seconds</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {detailRows.map((row) => (
                  <tr key={row.id}>
                    <td className="text-sm">{memberName(row.membership_id)}</td>
                    <td className="text-xs capitalize text-[color:var(--muted)]">{row.kind}</td>
                    <td className="max-w-[16rem]">
                      <span className="flex items-center gap-2">
                        <AppSiteIcon label={row.label} kind={row.kind} size={20} />
                        <span className="truncate">{row.label}</span>
                      </span>
                    </td>
                    <td className="tabular">{row.seconds}</td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="btn-ghost text-xs text-red-300 disabled:opacity-40"
                        disabled={deleteBusyId === row.id}
                        onClick={() => void onDeleteRow(row)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel mt-4 overflow-hidden">
        <div className="section-head border-b border-[color:var(--line)] px-5 py-4">
          <h2 className="section-title">Live workforce</h2>
        </div>
        {loading ? (
          <div className="space-y-2 p-5">
            <SkeletonBlock className="h-10" />
            <SkeletonBlock className="h-10" />
          </div>
        ) : live.length === 0 ? (
          <EmptyState title="No roster data" description="People list will appear when employees are active." />
        ) : (
          <ul className="divide-y divide-[color:var(--line)]">
            {live.map((r) => (
              <li key={r.membershipId} className="flex items-center justify-between px-5 py-3 text-sm">
                <span>{r.fullName || r.name}</span>
                <StatusBadge status={r.liveStatus || r.status || "offline"} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </DashboardShell>
  );
}