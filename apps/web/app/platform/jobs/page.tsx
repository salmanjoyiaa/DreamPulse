"use client";

import { DashboardShell } from "../../_components/dashboard-shell";
import { platformNav } from "../_lib/nav";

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
      <section className="panel max-w-2xl p-6">
        <h1 className="text-lg font-semibold">Jobs & retention</h1>
        <ul className="mt-4 space-y-3 text-sm">
          <li className="rounded-lg border border-[color:var(--line)] px-4 py-3">
            Screenshot purge — objects older than 7 days are ineligible for signed URLs and should be deleted by
            retention jobs.
          </li>
          <li className="rounded-lg border border-[color:var(--line)] px-4 py-3">
            Pulse queue flush — desktop clients retry offline heartbeats every 15s when online.
          </li>
        </ul>
      </section>
    </DashboardShell>
  );
}
