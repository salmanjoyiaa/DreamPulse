"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { EmptyState, SkeletonBlock } from "../../_components/empty-state";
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
  const [managerMembershipId, setManagerMembershipId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDepartmentId, setEditDepartmentId] = useState("");
  const [editManagerId, setEditManagerId] = useState("");

  const selected = teams.find((t) => t.id === selectedId) || null;
  const managerCandidates = employees.filter(
    (e) => e.role === "manager" || e.role === "admin" || e.role === "owner",
  );

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    else setRefreshing(true);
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
    } else {
      setTeams(tData.teams || []);
      setError(null);
    }
    setEmployees((eData.employees || []).filter((e: Employee) => e.isActive !== false));
    setDepartments(dData.departments || []);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function createTeam(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/admin/teams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        departmentId: departmentId || null,
        managerMembershipId: managerMembershipId || null,
      }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Create failed");
      return;
    }
    setName("");
    setManagerMembershipId("");
    await load({ silent: true });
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
    await load({ silent: true });
  }

  useEffect(() => {
    if (!selected) {
      setEditName("");
      setEditDepartmentId("");
      setEditManagerId("");
      return;
    }
    setEditName(selected.name);
    setEditDepartmentId(selected.department_id || "");
    setEditManagerId(selected.manager_membership_id || "");
  }, [selected]);

  async function saveTeamEdits(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    const res = await fetch("/api/admin/teams", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: selected.id,
        name: editName,
        departmentId: editDepartmentId || null,
        managerMembershipId: editManagerId || null,
      }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Update failed");
      return;
    }
    await load({ silent: true });
  }

  async function deleteTeam(id: string, teamName: string) {
    if (!window.confirm(`Delete team "${teamName}"? Members will be unassigned from this team.`)) return;
    const res = await fetch(`/api/admin/teams?id=${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Delete failed");
      return;
    }
    if (selectedId === id) setSelectedId(null);
    await load({ silent: true });
  }

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Organization"
      breadcrumb="Team / Teams"
      planBadge="Admin"
      profile={{ name: "Org admin", role: "Admin" }}
      groups={adminNav("teams")}
      actions={
        <button
          type="button"
          className="btn-ghost text-sm disabled:opacity-50"
          disabled={refreshing}
          onClick={() => void load({ silent: true })}
        >
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      }
    >
      {error ? <p className="mb-4 text-sm text-[color:var(--red)]">{error}</p> : null}
      <div className="mb-6">
        <h1 className="page-title">Teams</h1>
        <p className="page-subtitle">Group employees into teams and manage membership.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
        <section className="panel p-5">
          <h2 className="section-title">All teams</h2>
          <form onSubmit={createTeam} className="mt-4 space-y-2">
            <input
              className="dp-input"
              placeholder="Team name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <select
              className="dp-input"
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
            <select
              className="dp-input"
              value={managerMembershipId}
              onChange={(e) => setManagerMembershipId(e.target.value)}
            >
              <option value="">No team manager</option>
              {managerCandidates.map((e) => (
                <option key={e.membershipId} value={e.membershipId}>
                  {e.fullName}
                  {e.role !== "manager" ? ` (${e.role})` : ""}
                </option>
              ))}
            </select>
            <button type="submit" disabled={busy} className="btn-primary disabled:opacity-50">
              {busy ? "Creating…" : "Create team"}
            </button>
          </form>
          {loading ? (
            <div className="mt-6 space-y-2">
              <SkeletonBlock className="h-10" />
              <SkeletonBlock className="h-10" />
            </div>
          ) : teams.length === 0 ? (
            <div className="mt-6">
              <EmptyState
                title="No teams yet"
                description="Create a team to assign employees and optional manager scope."
              />
            </div>
          ) : (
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
                        void deleteTeam(t.id, t.name);
                      }}
                    >
                      Delete
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="panel p-5">
          <h2 className="section-title">{selected ? `Members · ${selected.name}` : "Select a team"}</h2>
          {selected ? (
            <form onSubmit={saveTeamEdits} className="mt-4 space-y-2 rounded-lg border border-[color:var(--line)] p-3">
              <p className="text-xs text-[color:var(--muted)]">Team settings</p>
              <input
                className="dp-input"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
              />
              <select
                className="dp-input"
                value={editDepartmentId}
                onChange={(e) => setEditDepartmentId(e.target.value)}
              >
                <option value="">No department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <select
                className="dp-input"
                value={editManagerId}
                onChange={(e) => setEditManagerId(e.target.value)}
              >
                <option value="">No team manager</option>
                {managerCandidates.map((e) => (
                  <option key={e.membershipId} value={e.membershipId}>
                    {e.fullName}
                    {e.role !== "manager" ? ` (${e.role})` : ""}
                  </option>
                ))}
              </select>
              <button type="submit" disabled={busy} className="btn-primary text-sm disabled:opacity-50">
                Save team
              </button>
            </form>
          ) : null}
          {selected ? (
            <ul className="mt-4 space-y-2">
              {employees.map((emp) => {
                const onTeam = selected.memberIds.includes(emp.membershipId);
                return (
                  <li
                    key={emp.membershipId}
                    className="flex items-center justify-between rounded-lg border border-[color:var(--line)] px-3 py-2 text-sm"
                  >
                    <div>
                      <div className="font-medium">{emp.fullName}</div>
                      <div className="text-xs text-[color:var(--muted)]">
                        {emp.email} · {emp.role}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-ghost text-xs"
                      onClick={() => void toggleMember(emp.membershipId, onTeam)}
                    >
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