"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "../_components/dashboard-shell";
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
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <h1 className="text-2xl font-semibold">Your team</h1>
      <p className="mt-1 text-sm text-[color:var(--muted)]">
        Scoped to people who report to you and teams you manage.
      </p>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <div className="panel p-4">
          <p className="text-xs text-[color:var(--muted)]">Working</p>
          <p className="mt-2 text-2xl font-semibold text-[color:var(--green)]">{summary.working}</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs text-[color:var(--muted)]">On break</p>
          <p className="mt-2 text-2xl font-semibold text-[color:var(--red)]">{summary.onBreak}</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs text-[color:var(--muted)]">Offline</p>
          <p className="mt-2 text-2xl font-semibold">{summary.offline}</p>
        </div>
      </div>
      <section className="panel mt-4 overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[color:var(--line)] text-[color:var(--muted)]">
            <tr>
              <th className="px-4 py-3">Member</th>
              <th className="px-4 py-3">Department</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.membershipId} className="border-b border-[color:var(--line)]/50">
                <td className="px-4 py-3 font-medium">{m.fullName}</td>
                <td className="px-4 py-3">{m.department || "—"}</td>
                <td className="px-4 py-3 capitalize">{m.liveStatus.replaceAll("_", " ")}</td>
              </tr>
            ))}
            {!members.length ? (
              <tr>
                <td colSpan={3} className="px-4 py-8 text-center text-[color:var(--muted)]">
                  No direct reports yet. Ask an admin to set reporting relationships or assign you as a team manager.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </DashboardShell>
  );
}
