"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { EmptyState, SkeletonBlock } from "../../_components/empty-state";
import { StatusBadge } from "../../_components/status-badge";
import { adminNav } from "../../_lib/nav-groups";
import type { ApprovalItem } from "../../_lib/pulse-types";

type StatusTab = "open" | "approved" | "rejected";

const TABS: { id: StatusTab; label: string }[] = [
  { id: "open", label: "Open" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
];

function tabClass(active: boolean) {
  return active
    ? "btn-ghost border-[color:var(--pulse)] bg-[color:var(--pulse)]/10 text-sm"
    : "btn-ghost text-sm";
}

function memberInitials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function fmtWhen(iso: string | undefined) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function ApprovalsPage() {
  const [rows, setRows] = useState<ApprovalItem[]>([]);
  const [tab, setTab] = useState<StatusTab>("open");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [profile, setProfile] = useState({ name: "Org admin", role: "Admin" });
  const [workspace, setWorkspace] = useState("Organization");

  const openCount = useMemo(() => rows.filter((i) => i.status === "open").length, [rows]);

  const visible = useMemo(() => rows.filter((i) => i.status === tab), [rows, tab]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [meRes, res] = await Promise.all([fetch("/api/me"), fetch("/api/approvals")]);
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
      setError(data.error || "Unable to load approvals");
      setRows([]);
      setLoading(false);
      return;
    }
    setRows(data.items || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function decide(id: string, status: "approved" | "rejected") {
    setBusyId(id);
    setError(null);
    const res = await fetch("/api/approvals", {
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
      breadcrumb="Workforce / Approvals"
      planBadge="Admin"
      profile={profile}
      groups={adminNav("approvals", {
        approvals: openCount > 0 ? String(openCount) : undefined,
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
        <h1 className="page-title">Approvals</h1>
        <p className="page-subtitle">Review and action workforce requests in the queue.</p>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => {
          const count = rows.filter((i) => i.status === t.id).length;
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

      <section className="panel p-4">
        <div className="section-head mb-4">
          <h2 className="section-title">Queue</h2>
          <span className="text-xs tabular text-[color:var(--muted)]">{visible.length} shown</span>
        </div>

        {loading ? (
          <div className="space-y-2">
            <SkeletonBlock className="h-20" />
            <SkeletonBlock className="h-20" />
          </div>
        ) : visible.length === 0 ? (
          <EmptyState
            title="No approvals"
            description={
              tab === "open" ? "Nothing in the queue right now." : `No ${tab} items to show.`
            }
          />
        ) : (
          <ul className="space-y-3">
            {visible.map((row) => {
              const initials = memberInitials(row.member);
              return (
                <li
                  key={row.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[color:var(--line)] bg-black/15 px-4 py-3"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[color:var(--pulse)]/15 text-[11px] font-semibold text-[color:var(--pulse)]">
                      {initials || "?"}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{row.member}</p>
                      <p className="mt-0.5 text-xs uppercase tracking-wide text-[color:var(--muted)]">
                        {String(row.type).replaceAll("_", " ")}
                      </p>
                      <p className="mt-2 text-sm text-[color:var(--muted)]">{row.detail}</p>
                      <p className="mt-1 text-xs text-[color:var(--muted)] tabular">
                        Requested {fmtWhen(row.createdAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {row.status === "open" ? (
                      <>
                        <button
                          type="button"
                          disabled={busyId === row.id}
                          className="btn-primary text-xs disabled:opacity-50"
                          onClick={() => void decide(row.id, "approved")}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={busyId === row.id}
                          className="btn-ghost text-xs disabled:opacity-50"
                          onClick={() => void decide(row.id, "rejected")}
                        >
                          Reject
                        </button>
                      </>
                    ) : (
                      <StatusBadge status={row.status} />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </DashboardShell>
  );
}