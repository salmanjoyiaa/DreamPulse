"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { EmptyState, SkeletonBlock } from "../../_components/empty-state";
import { StatusBadge } from "../../_components/status-badge";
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
  const [loading, setLoading] = useState(true);

  const nameByMembership = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of people) map.set(p.membershipId, p.name);
    return map;
  }, [people]);

  const load = useCallback(async () => {
    setError(null);
    const [projRes, peopleRes] = await Promise.all([
      fetch("/api/admin/projects"),
      fetch("/api/admin/employees"),
    ]);
    const proj = await projRes.json();
    const peopleData = await peopleRes.json();
    if (!projRes.ok) {
      setError(proj.error || "Unable to load projects");
      setLoading(false);
      return;
    }
    setProjects(proj.projects || []);
    setAssignments(proj.assignments || []);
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
    const firstProject = (proj.projects || [])[0] as Project | undefined;
    setProjectId((prev) => prev || firstProject?.id || "");
    setMembershipId((prev) => prev || list[0]?.membershipId || "");
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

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

  async function onUnassign(assignmentId: string) {
    setBusy(true);
    const res = await fetch("/api/admin/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "unassign", assignmentId }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Unassign failed");
      return;
    }
    await load();
  }

  async function onPatchProject(id: string, patch: { name?: string; status?: string }) {
    setBusy(true);
    const res = await fetch("/api/admin/projects", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Update failed");
      return;
    }
    await load();
  }

  async function onArchive(id: string) {
    if (!confirm("Archive this project? It will stay in history but no longer accept new work.")) return;
    setBusy(true);
    const res = await fetch(`/api/admin/projects?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Archive failed");
      return;
    }
    await load();
  }

  const activeProjects = projects.filter((p) => p.status !== "archived");

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Organization"
      breadcrumb="Work / Projects"
      planBadge="Admin"
      profile={{ name: "Org admin", role: "Admin" }}
      groups={adminNav("projects")}
      actions={
        <button type="button" className="btn-ghost text-sm" onClick={() => void load()} disabled={loading || busy}>
          Refresh
        </button>
      }
    >
      {error ? <p className="mb-4 text-sm text-[color:var(--red)]">{error}</p> : null}
      <div className="mb-6">
        <h1 className="page-title">Projects</h1>
        <p className="page-subtitle">Create projects, assign members, and archive completed work.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel p-5">
          <h2 className="section-title">Project list</h2>
          <form onSubmit={onCreate} className="mt-4 flex flex-wrap gap-2">
            <input
              className="dp-input min-w-0 flex-1"
              placeholder="Project name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <input
              className="dp-input w-28"
              placeholder="Code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <button type="submit" disabled={busy} className="btn-primary disabled:opacity-50">
              Create
            </button>
          </form>
          {loading ? (
            <div className="mt-6 space-y-2">
              <SkeletonBlock className="h-24" />
              <SkeletonBlock className="h-24" />
            </div>
          ) : projects.length === 0 ? (
            <div className="mt-6">
              <EmptyState title="No projects yet" description="Create a project to assign time tracking." />
            </div>
          ) : (
            <ul className="mt-6 space-y-3">
              {projects.map((p) => {
                const projectAssignments = assignments.filter((a) => a.project_id === p.id);
                return (
                  <li key={p.id} className="rounded-lg border border-[color:var(--line)] px-3 py-3 text-sm">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            className="dp-input h-8 min-w-[8rem] flex-1 border-transparent bg-transparent font-medium"
                            defaultValue={p.name}
                            disabled={p.status === "archived" || busy}
                            onBlur={(e) => {
                              const next = e.target.value.trim();
                              if (next && next !== p.name) void onPatchProject(p.id, { name: next });
                            }}
                          />
                          <select
                            className="dp-input h-8 w-auto text-xs"
                            value={p.status}
                            disabled={p.status === "archived" || busy}
                            onChange={(e) => void onPatchProject(p.id, { status: e.target.value })}
                          >
                            <option value="draft">draft</option>
                            <option value="active">active</option>
                            <option value="paused">paused</option>
                            <option value="archived">archived</option>
                          </select>
                        </div>
                        <p className="mt-0.5 text-xs text-[color:var(--muted)]">{p.code}</p>
                      </div>
                      {p.status !== "archived" ? (
                        <button
                          type="button"
                          className="btn-ghost text-xs text-red-300"
                          disabled={busy}
                          onClick={() => void onArchive(p.id)}
                        >
                          Archive
                        </button>
                      ) : null}
                    </div>
                    {projectAssignments.length > 0 ? (
                      <ul className="mt-3 space-y-1 border-t border-[color:var(--line)] pt-2">
                        {projectAssignments.map((a) => (
                          <li key={a.id} className="flex items-center justify-between gap-2 text-xs">
                            <span>{nameByMembership.get(a.membership_id) || a.membership_id}</span>
                            <button
                              type="button"
                              className="btn-ghost text-[10px]"
                              disabled={busy}
                              onClick={() => void onUnassign(a.id)}
                            >
                              Unassign
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-xs text-[color:var(--muted)]">No assignees</p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        <section className="panel p-5">
          <h2 className="section-title">Assign member</h2>
          <form onSubmit={onAssign} className="mt-4 grid gap-2">
            <select
              className="dp-input"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              disabled={activeProjects.length === 0}
            >
              {activeProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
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
            <button
              type="submit"
              disabled={busy || !projectId || !membershipId}
              className="btn-primary disabled:opacity-50"
            >
              Assign
            </button>
          </form>
        </section>
      </div>
    </DashboardShell>
  );
}