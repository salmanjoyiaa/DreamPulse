"use client";

import { FormEvent, useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { employeeNav } from "../../_lib/nav-groups";

type LeaveType = { id: string; name: string; paid?: boolean };
type LeaveItem = {
  id: string;
  leaveType?: string;
  startsOn: string;
  endsOn: string;
  reason?: string;
  status: string;
};

export default function EmployeeLeavePage() {
  const [types, setTypes] = useState<LeaveType[]>([]);
  const [items, setItems] = useState<LeaveItem[]>([]);
  const [leaveTypeId, setLeaveTypeId] = useState("");
  const [startsOn, setStartsOn] = useState("");
  const [endsOn, setEndsOn] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch("/api/leave");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to load leave");
      return;
    }
    setTypes(data.types || []);
    setItems(data.requests || data.items || []);
    if (!leaveTypeId && data.types?.[0]) setLeaveTypeId(data.types[0].id);
    setError(null);
  }

  useEffect(() => {
    void load();
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/leave", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leaveTypeId, startsOn, endsOn, reason }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Request failed");
      return;
    }
    setReason("");
    await load();
  }

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="My work"
      breadcrumb="My work / Leave"
      profile={{ name: "Employee", role: "Employee" }}
      groups={employeeNav("leave")}
      role="employee"
    >
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel p-5">
          <h1 className="text-lg font-semibold">Request leave</h1>
          <form onSubmit={onSubmit} className="mt-4 grid gap-3">
            <select
              className="h-10 rounded-md border border-[color:var(--line)] bg-black/30 px-3"
              value={leaveTypeId}
              onChange={(e) => setLeaveTypeId(e.target.value)}
            >
              {types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.paid === false ? " (unpaid)" : ""}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                className="h-10 rounded-md border border-[color:var(--line)] bg-black/30 px-3"
                value={startsOn}
                onChange={(e) => setStartsOn(e.target.value)}
                required
              />
              <input
                type="date"
                className="h-10 rounded-md border border-[color:var(--line)] bg-black/30 px-3"
                value={endsOn}
                onChange={(e) => setEndsOn(e.target.value)}
                required
              />
            </div>
            <textarea
              className="min-h-24 rounded-md border border-[color:var(--line)] bg-black/30 px-3 py-2"
              placeholder="Reason (optional)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <button type="submit" disabled={busy || !leaveTypeId} className="btn-primary disabled:opacity-50">
              Submit request
            </button>
          </form>
        </section>
        <section className="panel p-5">
          <h2 className="text-lg font-semibold">Your requests</h2>
          <ul className="mt-4 space-y-2">
            {items.map((item) => (
              <li key={item.id} className="rounded-lg border border-[color:var(--line)] px-3 py-2 text-sm">
                <div className="font-medium">
                  {item.leaveType || "Leave"} · {item.status}
                </div>
                <div className="text-[color:var(--muted)]">
                  {item.startsOn} → {item.endsOn}
                </div>
              </li>
            ))}
            {items.length === 0 ? (
              <li className="text-sm text-[color:var(--muted)]">No leave requests yet.</li>
            ) : null}
          </ul>
        </section>
      </div>
    </DashboardShell>
  );
}
