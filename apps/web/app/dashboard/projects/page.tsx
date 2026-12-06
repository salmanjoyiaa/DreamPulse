"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { employeeNav } from "../../_lib/nav-groups";

type Project = { id: string; name: string; code?: string };

export default function EmployeeProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/me/projects");
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Unable to load");
          return;
        }
        setProjects(data.projects || []);
        setError(null);
      } catch {
        setError("Unable to load projects");
      }
    })();
  }, []);

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="My work"
      breadcrumb="My work / Projects"
      profile={{ name: "Employee", role: "Employee" }}
      groups={employeeNav("projects")}
      role="employee"
    >
      <h1 className="mb-2 text-xl font-semibold">Projects</h1>
      <p className="mb-6 text-sm text-[color:var(--muted)]">
        Assigned projects appear here. Select them on the dashboard or desktop tracker to log time.
      </p>
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <section className="panel space-y-3 p-4">
        {projects.map((project) => (
          <article key={project.id} className="rounded-lg border border-[color:var(--line)] p-3">
            <p className="text-sm font-medium">{project.name}</p>
            {project.code ? <p className="text-xs text-[color:var(--muted)]">{project.code}</p> : null}
          </article>
        ))}
        {!projects.length ? (
          <p className="text-sm text-[color:var(--muted)]">No projects assigned yet.</p>
        ) : null}
      </section>
    </DashboardShell>
  );
}
