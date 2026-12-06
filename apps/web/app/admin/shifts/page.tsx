"use client";

import { FormEvent, useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { adminNav } from "../../_lib/nav-groups";

type Template = {
  id: string;
  name: string;
  start_time: string;
  end_time: string;
  goal_seconds?: number;
};
type Assignment = {
  id: string;
  membershipId: string;
  templateId: string;
  memberName: string;
  templateName?: string;
  startTime?: string;
  endTime?: string;
  effectiveFrom: string;
};
type Person = { membershipId: string; name: string };

export default function AdminShiftsPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [name, setName] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:30");
  const [membershipId, setMembershipId] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const [shiftsRes, peopleRes] = await Promise.all([
      fetch("/api/admin/shifts"),
      fetch("/api/admin/employees"),
    ]);
    const shifts = await shiftsRes.json();
    const peopleData = await peopleRes.json();
    if (!shiftsRes.ok) {
      setError(shifts.error || "Unable to load shifts");
      return;
    }
    setTemplates(shifts.templates || []);
    setAssignments(shifts.assignments || []);
    const list = (peopleData.employees || peopleData.items || []).map((e: any) => ({
      membershipId: e.membershipId || e.id,
      name: e.name || e.fullName || e.email || "Member",
    }));
    setPeople(list);
    if (!membershipId && list[0]) setMembershipId(list[0].membershipId);
    if (!templateId && shifts.templates?.[0]) setTemplateId(shifts.templates[0].id);
    setError(null);
  }

  useEffect(() => {
    void load();
  }, []);

  async function onCreateTemplate(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/admin/shifts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "template", name, startTime, endTime }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Create failed");
      return;
    }
    setName("");
    await load();
  }

  async function onAssign(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/admin/shifts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "assign", membershipId, templateId }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Assign failed");
      return;
    }
    await load();
  }

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Organization"
      breadcrumb="Operations / Shifts"
      planBadge="Admin"
      profile={{ name: "Org admin", role: "Admin" }}
      groups={adminNav("shifts")}
    >
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel p-5">
          <h1 className="text-lg font-semibold">Shift templates</h1>
          <form onSubmit={onCreateTemplate} className="mt-4 grid gap-2 sm:grid-cols-4">
            <input
              className="h-10 rounded-md border border-[color:var(--line)] bg-black/30 px-3 sm:col-span-2"
              placeholder="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <input
              type="time"
              className="h-10 rounded-md border border-[color:var(--line)] bg-black/30 px-3"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              required
            />
            <input
              type="time"
              className="h-10 rounded-md border border-[color:var(--line)] bg-black/30 px-3"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              required
            />
            <button type="submit" disabled={busy} className="btn-primary sm:col-span-4 disabled:opacity-50">
              Create template
            </button>
          </form>
          <ul className="mt-6 space-y-2">
            {templates.map((t) => (
              <li key={t.id} className="rounded-lg border border-[color:var(--line)] px-3 py-2 text-sm">
                <span className="font-medium">{t.name}</span>
                <span className="ml-2 text-[color:var(--muted)]">
                  {String(t.start_time).slice(0, 5)} – {String(t.end_time).slice(0, 5)}
                </span>
              </li>
            ))}
            {templates.length === 0 ? (
              <li className="text-sm text-[color:var(--muted)]">No templates yet.</li>
            ) : null}
          </ul>
        </section>

        <section className="panel p-5">
          <h2 className="text-lg font-semibold">Assignments</h2>
          <form onSubmit={onAssign} className="mt-4 grid gap-2">
            <select
              className="h-10 rounded-md border border-[color:var(--line)] bg-black/30 px-3"
              value={membershipId}
              onChange={(e) => setMembershipId(e.target.value)}
            >
              {people.map((p) => (
                <option key={p.membershipId} value={p.membershipId}>
                  {p.name}
                </option>
              ))}
            </select>
            <select
              className="h-10 rounded-md border border-[color:var(--line)] bg-black/30 px-3"
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <button type="submit" disabled={busy || !templateId || !membershipId} className="btn-primary disabled:opacity-50">
              Assign shift
            </button>
          </form>
          <ul className="mt-6 space-y-2">
            {assignments.map((a) => (
              <li key={a.id} className="rounded-lg border border-[color:var(--line)] px-3 py-2 text-sm">
                <div className="font-medium">{a.memberName}</div>
                <div className="text-[color:var(--muted)]">
                  {a.templateName} · from {a.effectiveFrom}
                </div>
              </li>
            ))}
            {assignments.length === 0 ? (
              <li className="text-sm text-[color:var(--muted)]">No assignments yet.</li>
            ) : null}
          </ul>
        </section>
      </div>
    </DashboardShell>
  );
}
