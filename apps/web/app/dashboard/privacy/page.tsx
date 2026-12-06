"use client";

import { DashboardShell } from "../../_components/dashboard-shell";
import { employeeNav } from "../../_lib/nav-groups";

export default function PrivacyPage() {
  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="My work"
      breadcrumb="My work / What is collected"
      profile={{ name: "Employee", role: "Employee" }}
      groups={employeeNav("privacy")}
      role="employee"
    >
      <section className="panel max-w-2xl p-6">
        <h1 className="text-xl font-semibold">What is collected</h1>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          DreamPulse records attendance signals so your organization can verify time worked. It does not record
          keystrokes, passwords, or private chat content.
        </p>
        <ul className="mt-6 space-y-3 text-sm">
          <li className="rounded-lg border border-[color:var(--line)] px-4 py-3">
            <strong>Attendance</strong> — clock in/out, breaks, and project selection
          </li>
          <li className="rounded-lg border border-[color:var(--line)] px-4 py-3">
            <strong>Activity pulses</strong> — coarse interaction coverage (mouse/keyboard present), not a score
          </li>
          <li className="rounded-lg border border-[color:var(--line)] px-4 py-3">
            <strong>Screenshots</strong> — only if your org publishes an approved policy and you acknowledge it;
            retained at most 7 days
          </li>
          <li className="rounded-lg border border-[color:var(--line)] px-4 py-3">
            <strong>Applications &amp; sites</strong> — foreground app name and browser window title/host while
            clocked in, only when the published policy enables tracking (not keystrokes or passwords)
          </li>
          <li className="rounded-lg border border-[color:var(--line)] px-4 py-3">
            <strong>Device</strong> — enrolled tracker identity for sync and security
          </li>
        </ul>
      </section>
    </DashboardShell>
  );
}
