"use client";

import { FormEvent, useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { adminNav } from "../../_lib/nav-groups";

type Team = {
  id: string;
  name: string;
  department_id: string | null;
  manager_membership_id: string | null;
  memberIds: string[];
  memberCount: number;
};

type Employee = {
  membershipId: string;
  fullName: string;
  email: string | null;
  role: string;
  isActive?: boolean;
};
type Department = { id: string; name: string };

export default function AdminTeamsPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const selected = teams.find((t) => t.id === selectedId) || null;

  async function load() {
    const [tRes, eRes, dRes] = await Promise.all([
      fetch("/api/admin/teams"),
      fetch("/api/admin/employees"),
      fetch("/api/admin/departments"),
    ]);
    const tData = await tRes.json();
    const eData = await eRes.json();
    const dData = await dRes.json();
    if (!tRes.ok) {
      setError(tData.error || "Unable to load teams");
      return;
    }
    setTeams(tData.teams || []);
    setEmployees((eData.employees || []).filter((e: Employee) => e.isActive !== false));
    setDepartments(dData.departments || []);
    setError(null);
  }

  useEffect(() => {
    void load();
  }, []);

  async function createTeam(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/admin/teams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, departmentId: departmentId || null }),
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

  async function toggleMember(membershipId: string, onTeam: boolean) {
    if (!selected) return;
    const res = await fetch(`/api/admin/teams/${selected.id}/members`, {
      method: onTeam ? "DELETE" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ membershipIds: [membershipId] }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Update failed");
      return;
    }
    await load();
  }

  async function deleteTeam(id: string) {
    const res = await fetch(`/api/admin/teams?id=${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Delete failed");
      return;
    }
    if (selectedId === id) setSelectedId(null);
    await load();
  }

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Organization"
      breadcrumb="Team / Teams"
      planBadge="Admin"
      profile={{ name: "Org admin", role: "Admin" }}
      groups={adminNav("teams")}
    >
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
        <section className="panel p-5">
          <h1 className="text-lg font-semibold">Teams</h1>
          <form onSubmit={createTeam} className="mt-4 space-y-2">
            <input
              className="h-10 w-full rounded-md border border-[color:var(--line)] bg-black/30 px-3"
              placeholder="Team name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <select
              className="h-10 w-full rounded-md border border-[color:var(--line)] bg-black/30 px-3"
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
            >
              <option value="">No department</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <button type="submit" disabled={busy} className="btn-primary disabled:opacity-50">
              {busy ? "Creating…" : "Create team"}
            </button>
          </form>
          <ul className="mt-6 space-y-2">
            {teams.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(t.id)}
                  className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm ${
                    selectedId === t.id
                      ? "border-[color:var(--pulse)] bg-[color:var(--pulse)]/10"
                      : "border-[color:var(--line)]"
                  }`}
                >
                  <span>
                    {t.name}
                    <span className="ml-2 text-xs text-[color:var(--muted)]">{t.memberCount} members</span>
                  </span>
                  <span
                    className="text-xs text-red-300"
                    onClick={(e) => {
                      e.stopPropagation();
                      void deleteTeam(t.id);
                    }}
                  >
                    Delete
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section className="panel p-5">
          <h2 className="text-lg font-semibold">{selected ? `Members · ${selected.name}` : "Select a team"}</h2>
          {selected ? (
            <ul className="mt-4 space-y-2">
              {employees.map((emp) => {
                const onTeam = selected.memberIds.includes(emp.membershipId);
                return (
                  <li key={emp.membershipId} className="flex items-center justify-between rounded-lg border border-[color:var(--line)] px-3 py-2 text-sm">
                    <div>
                      <div className="font-medium">{emp.fullName}</div>
                      <div className="text-xs text-[color:var(--muted)]">
                        {emp.email} · {emp.role}
                      </div>
                    </div>
                    <button type="button" className="btn-ghost text-xs" onClick={() => void toggleMember(emp.membershipId, onTeam)}>
                      {onTeam ? "Remove" : "Add"}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-[color:var(--muted)]">Create or select a team to assign employees.</p>
          )}
        </section>
      </div>
    </DashboardShell>
  );
}
