"use client";

import { DashboardShell } from "../../_components/dashboard-shell";
import { platformNav } from "../_lib/nav";

const JOBS = [
  {
    title: "Screenshot purge",
    detail:
      "Objects older than 7 days are ineligible for signed URLs and should be deleted by retention jobs.",
  },
  {
    title: "Pulse queue flush",
    detail: "Desktop clients retry offline heartbeats every 15s when online.",
  },
];

export default function PlatformJobsPage() {
  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Platform"
      breadcrumb="Platform / Jobs"
      planBadge="Superadmin"
      profile={{ name: "Platform", role: "Superadmin" }}
      groups={platformNav("jobs")}
    >
      <div className="mb-6">
        <h1 className="page-title">Jobs & retention</h1>
        <p className="page-subtitle">Background work tied to capture policy and desktop sync.</p>
      </div>

      <section className="panel max-w-2xl p-5">
        <h2 className="section-title">Scheduled work</h2>
        <ul className="mt-4 space-y-3 text-sm">
          {JOBS.map((job) => (
            <li key={job.title} className="rounded-lg border border-[color:var(--line)] px-4 py-3">
              <p className="font-medium">{job.title}</p>
              <p className="mt-1 text-[color:var(--muted)]">{job.detail}</p>
            </li>
          ))}
        </ul>
      </section>
    </DashboardShell>
  );
}