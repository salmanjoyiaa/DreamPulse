"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { EmptyState, SkeletonBlock } from "../../_components/empty-state";
import { adminNav } from "../../_lib/nav-groups";

type AuditRow = {
  id?: string;
  action?: string;
  actor?: string;
  created_at?: string;
  detail?: string;
};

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

export default function AdminAuditPage() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState<string>("all");

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    else setRefreshing(true);
    setError(null);
    const res = await fetch("/api/admin/audit");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to load audit events");
      setRows([]);
    } else {
      setRows(data.items || data.events || []);
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const actions = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) {
      if (r.action) set.add(r.action);
    }
    return [...set].sort();
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (actionFilter !== "all" && r.action !== actionFilter) return false;
      if (!q) return true;
      const hay = `${r.action ?? ""} ${r.actor ?? ""} ${r.detail ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [rows, search, actionFilter]);

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Organization"
      breadcrumb="Security / Audit"
      planBadge="Admin"
      profile={{ name: "Org admin", role: "Admin" }}
      groups={adminNav("audit")}
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn-ghost text-sm disabled:opacity-50"
            disabled={refreshing}
            onClick={() => void load({ silent: true })}
          >
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
          <Link href="/admin/settings" className="btn-ghost text-sm">
            Settings
          </Link>
        </div>
      }
    >
      <div className="mb-6">
        <h1 className="page-title">Security & audit</h1>
        <p className="page-subtitle">Review security-related events and configuration changes for your organization.</p>
      </div>
      <section className="panel overflow-hidden">
        <div className="space-y-3 border-b border-[color:var(--line)] px-5 py-4">
          <h2 className="section-title">Event log</h2>
          <input
            className="dp-input"
            placeholder="Search action, actor, or detail…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {actions.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              <FilterChip active={actionFilter === "all"} onClick={() => setActionFilter("all")}>
                All actions
              </FilterChip>
              {actions.map((a) => (
                <FilterChip key={a} active={actionFilter === a} onClick={() => setActionFilter(a)}>
                  {a}
                </FilterChip>
              ))}
            </div>
          ) : null}
        </div>
        {error ? <p className="p-5 text-sm text-[color:var(--red)]">{error}</p> : null}
        {loading ? (
          <div className="space-y-2 p-5">
            <SkeletonBlock className="h-12" />
            <SkeletonBlock className="h-12" />
            <SkeletonBlock className="h-12" />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            title={rows.length === 0 ? "No audit events yet" : "No matches"}
            description={
              rows.length === 0
                ? "Security and policy changes will appear here as your team uses DreamPulse."
                : "Try clearing search or action filters."
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="dp-table">
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Actor</th>
                  <th>When</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r, idx) => (
                  <tr key={r.id || idx}>
                    <td className="font-medium">{r.action || "event"}</td>
                    <td className="text-[color:var(--muted)]">{r.actor || "system"}</td>
                    <td className="text-xs text-[color:var(--muted)]">
                      {r.created_at ? new Date(r.created_at).toLocaleString() : "—"}
                    </td>
                    <td className="max-w-md truncate text-xs text-[color:var(--muted)]" title={r.detail}>
                      {r.detail || "—"}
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