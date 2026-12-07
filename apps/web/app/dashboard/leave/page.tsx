"use client";

import { FormEvent, useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { EmptyState } from "../../_components/empty-state";
import { StatusBadge } from "../../_components/status-badge";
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
      <div className="mb-6">
        <h1 className="page-title">Leave</h1>
        <p className="page-subtitle">Submit time-off requests and track approval status.</p>
      </div>
      {error ? <p className="mb-4 text-sm text-[color:var(--red)]">{error}</p> : null}
      <div className="grid gap-3 lg:grid-cols-2">
        <section className="panel p-5">
          <div className="section-head">
            <h2 className="section-title">Request leave</h2>
          </div>
          <form onSubmit={onSubmit} className="grid gap-3">
            <select
              className="dp-input"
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
                className="dp-input"
                value={startsOn}
                onChange={(e) => setStartsOn(e.target.value)}
                required
              />
              <input
                type="date"
                className="dp-input"
                value={endsOn}
                onChange={(e) => setEndsOn(e.target.value)}
                required
              />
            </div>
            <textarea
              className="dp-input min-h-24 h-auto py-2"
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
          <div className="section-head">
            <h2 className="section-title">Your requests</h2>
          </div>
          {items.length === 0 ? (
            <EmptyState title="No leave requests yet" description="Submit a request when you need time off." />
          ) : (
            <ul className="space-y-2">
              {items.map((item) => (
                <li key={item.id} className="rounded-lg border border-[color:var(--line)] px-3 py-2.5 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">{item.leaveType || "Leave"}</span>
                    <StatusBadge status={item.status} />
                  </div>
                  <div className="text-[color:var(--muted)]">
                    {item.startsOn} → {item.endsOn}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </DashboardShell>
  );
}