"use client";

import { DashboardShell } from "../../_components/dashboard-shell";
import { employeeNav } from "../../_lib/nav-groups";

export default function TimesheetPage() {
  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="My work"
      breadcrumb="My work / Timesheet"
      profile={{ name: "Employee", role: "Employee" }}
      groups={employeeNav("timesheet")}
      role="employee"
    >
      <h1 className="mb-2 text-xl font-semibold">Timesheet</h1>
      <p className="mb-6 text-sm text-[color:var(--muted)]">
        Day-level attendance will appear here from verified sessions. Open the desktop tracker to record today&apos;s
        work.
      </p>
      <section className="panel p-6 text-sm text-[color:var(--muted)]">
        No timesheet rows yet for this account. Clock in from the tracker to start logging.
      </section>
    </DashboardShell>
  );
}
