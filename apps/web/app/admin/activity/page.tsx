"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { adminNav } from "../../_lib/nav-groups";

type ActivityItem = { kind: string; label: string; seconds: number };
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

export default function AdminActivityPage() {
  const [apps, setApps] = useState<ActivityItem[]>([]);
  const [sites, setSites] = useState<ActivityItem[]>([]);
  const [live, setLive] = useState<LiveRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [day, setDay] = useState("");

  useEffect(() => {
    setDay(new Date().toISOString().slice(0, 10));
  }, []);

  useEffect(() => {
    if (!day) return;
    void (async () => {
      const [actRes, empRes] = await Promise.all([
        fetch(`/api/admin/activity?day=${day}`),
        fetch("/api/admin/employees"),
      ]);
      const act = await actRes.json();
      const emp = await empRes.json();
      if (!actRes.ok) {
        setError(act.error || "Unable to load activity");
        return;
      }
      setApps(act.apps || []);
      setSites(act.sites || []);
      if (empRes.ok) {
        setLive(
          (emp.employees || []).map((e: any) => ({
            membershipId: e.membershipId,
            fullName: e.fullName || e.name,
            liveStatus: e.liveStatus,
          })),
        );
      }
      setError(null);
    })();
  }, [day]);

  const maxApp = Math.max(1, ...apps.map((a) => a.seconds));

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
      <div className="mb-4 flex items-center gap-3">
        <h1 className="text-xl font-semibold">Activity</h1>
        <input
          type="date"
          className="h-9 rounded-md border border-[color:var(--line)] bg-black/30 px-3 text-sm"
          value={day}
          onChange={(e) => setDay(e.target.value)}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel p-5">
          <h2 className="text-sm font-medium">Applications (clocked-in)</h2>
          <p className="mt-1 text-xs text-[color:var(--muted)]">
            Aggregated from desktop foreground process while working. Requires policy track_applications.
          </p>
          <ul className="mt-4 space-y-3">
            {apps.map((a) => (
              <li key={a.label}>
                <div className="mb-1 flex justify-between text-sm">
                  <span>{a.label}</span>
                  <span className="tabular text-[color:var(--muted)]">{fmtHours(a.seconds)}</span>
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
              <li className="text-sm text-[color:var(--muted)]">No application time for this day.</li>
            ) : null}
          </ul>
        </section>
        <section className="panel p-5">
          <h2 className="text-sm font-medium">Sites (from browser titles)</h2>
          <p className="mt-1 text-xs text-[color:var(--muted)]">
            Host or page title inferred from browser window titles when track_websites is on. Not a keylogger.
          </p>
          <ul className="mt-4 space-y-2 text-sm">
            {sites.map((s) => (
              <li key={s.label} className="flex justify-between border-b border-[color:var(--line)] py-2">
                <span className="truncate pr-3">{s.label}</span>
                <span className="tabular text-[color:var(--muted)]">{fmtHours(s.seconds)}</span>
              </li>
            ))}
            {sites.length === 0 ? (
              <li className="text-[color:var(--muted)]">No site time for this day.</li>
            ) : null}
          </ul>
        </section>
      </div>
      <section className="panel mt-4 overflow-hidden">
        <div className="border-b border-[color:var(--line)] px-5 py-4">
          <h2 className="text-sm font-medium">Live workforce</h2>
        </div>
        <ul className="divide-y divide-[color:var(--line)]">
          {live.map((r) => (
            <li key={r.membershipId} className="flex justify-between px-5 py-3 text-sm">
              <span>{r.fullName || r.name}</span>
              <span className="capitalize text-[color:var(--muted)]">
                {(r.liveStatus || r.status || "offline").replaceAll("_", " ")}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </DashboardShell>
  );
}
