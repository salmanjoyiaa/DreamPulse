"use client";

import { FormEvent, useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { adminNav } from "../../_lib/nav-groups";

type Project = { id: string; code: string; name: string; status: string };
type Assignment = { id: string; project_id: string; membership_id: string };
type Person = { membershipId: string; name: string };

export default function AdminProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [projectId, setProjectId] = useState("");
  const [membershipId, setMembershipId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const [projRes, peopleRes] = await Promise.all([
      fetch("/api/admin/projects"),
      fetch("/api/admin/employees"),
    ]);
    const proj = await projRes.json();
    const peopleData = await peopleRes.json();
    if (!projRes.ok) {
      setError(proj.error || "Unable to load projects");
      return;
    }
    setProjects(proj.projects || []);
    setAssignments(proj.assignments || []);
    const list = (peopleData.employees || peopleData.items || []).map((e: any) => ({
      membershipId: e.membershipId || e.id,
      name: e.name || e.fullName || e.email || "Member",
    }));
    setPeople(list);
    if (!projectId && proj.projects?.[0]) setProjectId(proj.projects[0].id);
    if (!membershipId && list[0]) setMembershipId(list[0].membershipId);
    setError(null);
  }

  useEffect(() => {
    void load();
  }, []);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/admin/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "create", name, code: code || name.slice(0, 8).toUpperCase() }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Create failed");
      return;
    }
    setName("");
    setCode("");
    await load();
  }

  async function onAssign(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/admin/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "assign", projectId, membershipId }),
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
      breadcrumb="Work / Projects"
      planBadge="Admin"
      profile={{ name: "Org admin", role: "Admin" }}
      groups={adminNav("projects")}
    >
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel p-5">
          <h1 className="text-lg font-semibold">Projects</h1>
          <form onSubmit={onCreate} className="mt-4 flex flex-wrap gap-2">
            <input
              className="h-10 flex-1 rounded-md border border-[color:var(--line)] bg-black/30 px-3"
              placeholder="Project name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <input
              className="h-10 w-28 rounded-md border border-[color:var(--line)] bg-black/30 px-3"
              placeholder="Code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <button type="submit" disabled={busy} className="btn-primary disabled:opacity-50">
              Create
            </button>
          </form>
          <ul className="mt-6 space-y-2">
            {projects.map((p) => {
              const count = assignments.filter((a) => a.project_id === p.id).length;
              return (
                <li key={p.id} className="rounded-lg border border-[color:var(--line)] px-3 py-2 text-sm">
                  <div className="flex justify-between">
                    <span className="font-medium">{p.name}</span>
                    <span className="text-[color:var(--muted)]">{p.code}</span>
                  </div>
                  <div className="mt-1 text-xs text-[color:var(--muted)]">
                    {count} assigned · {p.status}
                  </div>
                  <div className="mt-2 h-1.5 rounded bg-white/10">
                    <div
                      className="h-1.5 rounded bg-[color:var(--pulse)]"
                      style={{ width: `${Math.min(100, count * 20)}%` }}
                    />
                  </div>
                </li>
              );
            })}
            {projects.length === 0 ? (
              <li className="text-sm text-[color:var(--muted)]">No projects yet.</li>
            ) : null}
          </ul>
        </section>
        <section className="panel p-5">
          <h2 className="text-lg font-semibold">Assign member</h2>
          <form onSubmit={onAssign} className="mt-4 grid gap-2">
            <select
              className="h-10 rounded-md border border-[color:var(--line)] bg-black/30 px-3"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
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
            <button type="submit" disabled={busy || !projectId || !membershipId} className="btn-primary disabled:opacity-50">
              Assign
            </button>
          </form>
        </section>
      </div>
    </DashboardShell>
  );
}
