"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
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

export default function AdminDevicesPage() {
  const [items, setItems] = useState<Device[]>([]);
  const [summary, setSummary] = useState({ enrolled: 0, stale: 0, awaiting: 0 });
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/admin/devices");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to load devices");
      return;
    }
    setItems(data.items || []);
    setSummary(data.summary || { enrolled: 0, stale: 0, awaiting: 0 });
    setError(null);
  }

  useEffect(() => {
    void load();
  }, []);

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
    await load();
  }

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Organization"
      breadcrumb="Admin / Devices"
      planBadge="Admin"
      profile={{ name: "Org admin", role: "Admin" }}
      groups={adminNav("devices")}
    >
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <div className="mb-4">
        <h1 className="text-xl font-semibold">Devices</h1>
        <p className="text-sm text-[color:var(--muted)]">
          {summary.enrolled} enrolled · {summary.stale} stale · {summary.awaiting} awaiting approval
        </p>
      </div>
      <section className="panel overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-white/[0.03] text-[color:var(--muted)]">
            <tr>
              <th className="px-5 py-3 font-medium">Member</th>
              <th className="px-5 py-3 font-medium">Device</th>
              <th className="px-5 py-3 font-medium">System</th>
              <th className="px-5 py-3 font-medium">App</th>
              <th className="px-5 py-3 font-medium">Heartbeat</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {items.map((d) => (
              <tr key={d.id} className="border-t border-[color:var(--line)]">
                <td className="px-5 py-3">{d.memberName}</td>
                <td className="px-5 py-3">{d.deviceAlias}</td>
                <td className="px-5 py-3">{d.osName || "—"}</td>
                <td className="px-5 py-3">{d.appVersion || "—"}</td>
                <td className="px-5 py-3 text-[color:var(--muted)]">
                  {d.lastSeenAt ? new Date(d.lastSeenAt).toLocaleString() : "—"}
                </td>
                <td className="px-5 py-3 capitalize">{d.status.replaceAll("_", " ")}</td>
                <td className="px-5 py-3 text-right">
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
            ))}
            {items.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-8 text-[color:var(--muted)]">
                  No devices enrolled yet. Employees enroll when the desktop tracker starts.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </DashboardShell>
  );
}
