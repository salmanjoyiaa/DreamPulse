"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { EmptyState, SkeletonBlock } from "../../_components/empty-state";
import { adminNav } from "../../_lib/nav-groups";

type Template = {
  id: string;
  name: string;
  start_time: string;
  end_time: string;
  goal_seconds?: number;
  break_minutes?: number;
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

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

export default function AdminShiftsPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [name, setName] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:30");
  const [goalSeconds, setGoalSeconds] = useState("");
  const [breakMinutes, setBreakMinutes] = useState("");
  const [membershipId, setMembershipId] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setEffectiveFrom(todayIsoDate());
  }, []);

  const load = useCallback(async () => {
    setError(null);
    const [shiftsRes, peopleRes] = await Promise.all([
      fetch("/api/admin/shifts"),
      fetch("/api/admin/employees"),
    ]);
    const shifts = await shiftsRes.json();
    const peopleData = await peopleRes.json();
    if (!shiftsRes.ok) {
      setError(shifts.error || "Unable to load shifts");
      setLoading(false);
      return;
    }
    setTemplates(shifts.templates || []);
    setAssignments(shifts.assignments || []);
    const list = (peopleData.employees || peopleData.items || []).map((e: {
      membershipId?: string;
      id?: string;
      name?: string;
      fullName?: string;
      email?: string;
    }) => ({
      membershipId: e.membershipId || e.id || "",
      name: e.name || e.fullName || e.email || "Member",
    }));
    setPeople(list);
    setMembershipId((prev) => prev || list[0]?.membershipId || "");
    setTemplateId((prev) => prev || shifts.templates?.[0]?.id || "");
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function onCreateTemplate(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const body: Record<string, unknown> = {
      action: "template",
      name,
      startTime,
      endTime,
    };
    const goal = goalSeconds.trim() ? Number(goalSeconds) : undefined;
    const brk = breakMinutes.trim() ? Number(breakMinutes) : undefined;
    if (typeof goal === "number" && !Number.isNaN(goal)) body.goalSeconds = goal;
    if (typeof brk === "number" && !Number.isNaN(brk)) body.breakMinutes = brk;

    const res = await fetch("/api/admin/shifts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Create failed");
      return;
    }
    setName("");
    setGoalSeconds("");
    setBreakMinutes("");
    await load();
  }

  async function onAssign(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/admin/shifts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "assign",
        membershipId,
        templateId,
        effectiveFrom: effectiveFrom || todayIsoDate(),
      }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Assign failed");
      return;
    }
    await load();
  }

  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null);
  const [editName, setEditName] = useState("");
  const [editStart, setEditStart] = useState("09:00");
  const [editEnd, setEditEnd] = useState("17:30");
  const [editGoal, setEditGoal] = useState("");
  const [editBreak, setEditBreak] = useState("");

  function openEditTemplate(t: Template) {
    setEditingTemplate(t);
    setEditName(t.name);
    setEditStart(String(t.start_time).slice(0, 5));
    setEditEnd(String(t.end_time).slice(0, 5));
    setEditGoal(typeof t.goal_seconds === "number" ? String(t.goal_seconds) : "");
    setEditBreak(typeof t.break_minutes === "number" ? String(t.break_minutes) : "");
  }

  async function onSaveTemplate(e: FormEvent) {
    e.preventDefault();
    if (!editingTemplate) return;
    setBusy(true);
    const body: Record<string, unknown> = {
      id: editingTemplate.id,
      name: editName,
      startTime: editStart,
      endTime: editEnd,
    };
    const goal = editGoal.trim() ? Number(editGoal) : undefined;
    const brk = editBreak.trim() ? Number(editBreak) : undefined;
    if (typeof goal === "number" && !Number.isNaN(goal)) body.goalSeconds = goal;
    if (typeof brk === "number" && !Number.isNaN(brk)) body.breakMinutes = brk;
    const res = await fetch("/api/admin/shifts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Update failed");
      return;
    }
    setEditingTemplate(null);
    await load();
  }

  async function onDelete(id: string, kind: "template" | "assignment") {
    const label = kind === "template" ? "Delete this shift template?" : "Remove this assignment?";
    if (!confirm(label)) return;
    setBusy(true);
    const res = await fetch(
      `/api/admin/shifts?id=${encodeURIComponent(id)}&kind=${kind}`,
      { method: "DELETE" },
    );
    setBusy(false);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Delete failed");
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
      actions={
        <button type="button" className="btn-ghost text-sm" onClick={() => void load()} disabled={loading || busy}>
          Refresh
        </button>
      }
    >
      {error ? <p className="mb-4 text-sm text-[color:var(--red)]">{error}</p> : null}
      <div className="mb-6">
        <h1 className="page-title">Shifts</h1>
        <p className="page-subtitle">Define shift templates and assign them to team members.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel p-5">
          <h2 className="section-title">Shift templates</h2>
          <form onSubmit={onCreateTemplate} className="mt-4 grid gap-2 sm:grid-cols-2">
            <input
              className="dp-input sm:col-span-2"
              placeholder="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <input
              type="time"
              className="dp-input"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              required
            />
            <input
              type="time"
              className="dp-input"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              required
            />
            <input
              type="number"
              className="dp-input"
              placeholder="Goal seconds (optional)"
              min={0}
              value={goalSeconds}
              onChange={(e) => setGoalSeconds(e.target.value)}
            />
            <input
              type="number"
              className="dp-input"
              placeholder="Break minutes (optional)"
              min={0}
              value={breakMinutes}
              onChange={(e) => setBreakMinutes(e.target.value)}
            />
            <button type="submit" disabled={busy} className="btn-primary sm:col-span-2 disabled:opacity-50">
              Create template
            </button>
          </form>
          {loading ? (
            <div className="mt-6 space-y-2">
              <SkeletonBlock className="h-14" />
              <SkeletonBlock className="h-14" />
            </div>
          ) : templates.length === 0 ? (
            <div className="mt-6">
              <EmptyState title="No templates yet" description="Add a template before assigning shifts." />
            </div>
          ) : (
            <ul className="mt-6 space-y-2">
              {templates.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[color:var(--line)] px-3 py-2 text-sm"
                >
                  <div>
                    <span className="font-medium">{t.name}</span>
                    <span className="ml-2 text-[color:var(--muted)]">
                      {String(t.start_time).slice(0, 5)} – {String(t.end_time).slice(0, 5)}
                    </span>
                    {typeof t.goal_seconds === "number" ? (
                      <span className="ml-2 text-xs text-[color:var(--muted)]">
                        · {Math.round(t.goal_seconds / 3600)}h goal
                      </span>
                    ) : null}
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      className="btn-ghost text-xs"
                      disabled={busy}
                      onClick={() => openEditTemplate(t)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn-ghost text-xs text-red-300"
                      disabled={busy}
                      onClick={() => void onDelete(t.id, "template")}
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {editingTemplate ? (
            <form
              onSubmit={onSaveTemplate}
              className="mt-4 grid gap-2 rounded-lg border border-[color:var(--pulse)]/35 bg-[color:var(--pulse)]/5 p-3 sm:grid-cols-2"
            >
              <p className="sm:col-span-2 text-xs font-medium text-[color:var(--muted)]">
                Edit · {editingTemplate.name}
              </p>
              <input
                className="dp-input sm:col-span-2"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
              />
              <input type="time" className="dp-input" value={editStart} onChange={(e) => setEditStart(e.target.value)} />
              <input type="time" className="dp-input" value={editEnd} onChange={(e) => setEditEnd(e.target.value)} />
              <input
                type="number"
                className="dp-input"
                placeholder="Goal seconds"
                min={0}
                value={editGoal}
                onChange={(e) => setEditGoal(e.target.value)}
              />
              <input
                type="number"
                className="dp-input"
                placeholder="Break minutes"
                min={0}
                value={editBreak}
                onChange={(e) => setEditBreak(e.target.value)}
              />
              <div className="flex gap-2 sm:col-span-2">
                <button type="submit" disabled={busy} className="btn-primary flex-1 disabled:opacity-50">
                  Save
                </button>
                <button
                  type="button"
                  className="btn-ghost flex-1"
                  onClick={() => setEditingTemplate(null)}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : null}
        </section>

        <section className="panel p-5">
          <h2 className="section-title">Assignments</h2>
          <form onSubmit={onAssign} className="mt-4 grid gap-2">
            <select
              className="dp-input"
              value={membershipId}
              onChange={(e) => setMembershipId(e.target.value)}
              disabled={people.length === 0}
            >
              {people.map((p) => (
                <option key={p.membershipId} value={p.membershipId}>
                  {p.name}
                </option>
              ))}
            </select>
            <select
              className="dp-input"
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
              disabled={templates.length === 0}
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <label className="text-xs text-[color:var(--muted)]">
              Effective from
              <input
                type="date"
                className="dp-input mt-1"
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
                required
              />
            </label>
            <button
              type="submit"
              disabled={busy || !templateId || !membershipId}
              className="btn-primary disabled:opacity-50"
            >
              Assign shift
            </button>
          </form>
          {loading ? (
            <div className="mt-6 space-y-2">
              <SkeletonBlock className="h-14" />
            </div>
          ) : assignments.length === 0 ? (
            <p className="mt-6 text-sm text-[color:var(--muted)]">No assignments yet.</p>
          ) : (
            <ul className="mt-6 space-y-2">
              {assignments.map((a) => (
                <li
                  key={a.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-[color:var(--line)] px-3 py-2 text-sm"
                >
                  <div>
                    <div className="font-medium">{a.memberName}</div>
                    <div className="text-[color:var(--muted)]">
                      {a.templateName} · from {a.effectiveFrom}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-ghost text-xs text-red-300"
                    disabled={busy}
                    onClick={() => void onDelete(a.id, "assignment")}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </DashboardShell>
  );
}