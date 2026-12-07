"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { EmptyState } from "../../_components/empty-state";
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
      <div className="mb-6">
        <h1 className="page-title">Projects</h1>
        <p className="page-subtitle">
          Assigned projects appear here. Select them on the dashboard or desktop tracker to log time.
        </p>
      </div>
      {error ? <p className="mb-4 text-sm text-[color:var(--red)]">{error}</p> : null}
      <section className="panel p-5">
        <div className="section-head">
          <h2 className="section-title">Your assignments</h2>
        </div>
        {!projects.length ? (
          <EmptyState title="No projects assigned yet" description="Your org admin will add you to projects when ready." />
        ) : (
          <div className="space-y-2">
            {projects.map((project) => (
              <article key={project.id} className="rounded-lg border border-[color:var(--line)] px-3 py-2.5">
                <p className="text-sm font-medium">{project.name}</p>
                {project.code ? <p className="text-xs text-[color:var(--muted)]">{project.code}</p> : null}
              </article>
            ))}
          </div>
        )}
      </section>
    </DashboardShell>
  );
}