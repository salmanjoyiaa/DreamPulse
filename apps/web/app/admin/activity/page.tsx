"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { adminNav } from "../../_lib/nav-groups";

type LiveRow = {
  membershipId?: string;
  name?: string;
  fullName?: string;
  status?: string;
  lastPulseAt?: string | null;
};

export default function AdminActivityPage() {
  const [rows, setRows] = useState<LiveRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/admin/employees");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to load live status");
        return;
      }
      setRows(
        (data.employees || []).map((e: any) => ({
          membershipId: e.membershipId,
          fullName: e.fullName || e.name,
          status: e.liveStatus,
          lastPulseAt: e.lastPulseAt || null,
        })),
      );
    })();
  }, []);

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Organization"
      breadcrumb="Work / Activity"
      planBadge="Admin"
      profile={{ name: "Org admin", role: "Admin" }}
      groups={adminNav("activity")}
      actions={
        <Link href="/admin/screenshots" className="btn-ghost text-sm">
          Screenshots
        </Link>
      }
    >
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <section className="panel overflow-hidden">
        <div className="border-b border-[color:var(--line)] px-5 py-4">
          <h1 className="text-lg font-semibold">Live activity</h1>
          <p className="text-sm text-[color:var(--muted)]">Latest pulse signals from the workforce</p>
        </div>
        <ul className="divide-y divide-[color:var(--line)]">
          {rows.map((r, idx) => (
            <li key={r.membershipId || idx} className="flex items-center justify-between px-5 py-3 text-sm">
              <span>{r.fullName || r.name || "Member"}</span>
              <span className="text-[color:var(--muted)]">
                {r.status || "offline"}
                {r.lastPulseAt ? ` · ${new Date(r.lastPulseAt).toLocaleTimeString()}` : ""}
              </span>
            </li>
          ))}
          {rows.length === 0 ? (
            <li className="px-5 py-8 text-sm text-[color:var(--muted)]">No live pulses yet.</li>
          ) : null}
        </ul>
      </section>
    </DashboardShell>
  );
}
