"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "../_components/dashboard-shell";
import { EmptyState } from "../_components/empty-state";
import { StatusBadge } from "../_components/status-badge";
import { managerNav } from "../_lib/nav-groups";

type Member = {
  membershipId: string;
  fullName: string;
  department: string | null;
  liveStatus: string;
};

export default function ManagerPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [summary, setSummary] = useState({ working: 0, onBreak: 0, offline: 0 });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/manager/reports");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to load team");
        return;
      }
      setMembers(data.members || []);
      setSummary(data.summary || { working: 0, onBreak: 0, offline: 0 });
      setError(null);
    })();
  }, []);

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Manager"
      breadcrumb="My team / Live status"
      planBadge="Manager"
      profile={{ name: "Manager", role: "Manager" }}
      groups={managerNav("overview")}
      role="manager"
    >
      {error ? <p className="mb-4 text-sm text-[color:var(--red)]">{error}</p> : null}

      <div className="mb-6">
        <h1 className="page-title">Your team</h1>
        <p className="page-subtitle">Scoped to people who report to you and teams you manage.</p>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <article className="panel kpi p-4">
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[color:var(--muted)]">Working</p>
          <p className="mt-2.5 text-[1.65rem] font-semibold tabular tracking-tight text-[color:var(--green)]">
            {summary.working}
          </p>
        </article>
        <article className="panel kpi p-4">
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[color:var(--muted)]">On break</p>
          <p className="mt-2.5 text-[1.65rem] font-semibold tabular tracking-tight text-[color:var(--red)]">
            {summary.onBreak}
          </p>
        </article>
        <article className="panel kpi p-4">
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[color:var(--muted)]">Offline</p>
          <p className="mt-2.5 text-[1.65rem] font-semibold tabular tracking-tight">{summary.offline}</p>
        </article>
      </div>

      <section className="panel mt-4 overflow-hidden p-5">
        <div className="section-head mb-4">
          <h2 className="section-title">Live roster</h2>
          <span className="text-xs tabular text-[color:var(--muted)]">{members.length} members</span>
        </div>
        {members.length ? (
          <div className="overflow-x-auto">
            <table className="dp-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Department</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.membershipId}>
                    <td className="font-medium">{m.fullName}</td>
                    <td className="text-[color:var(--muted)]">{m.department || "—"}</td>
                    <td>
                      <StatusBadge status={m.liveStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No direct reports yet"
            description="Ask an admin to set reporting relationships or assign you as a team manager."
          />
        )}
      </section>
    </DashboardShell>
  );
}