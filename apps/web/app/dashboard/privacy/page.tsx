"use client";

import { DashboardShell } from "../../_components/dashboard-shell";
import { employeeNav } from "../../_lib/nav-groups";

const COLLECTED_ITEMS = [
  {
    title: "Attendance",
    body: "Clock in/out, breaks, and project selection",
  },
  {
    title: "Activity pulses",
    body: "Coarse interaction coverage (mouse/keyboard present), not a score",
  },
  {
    title: "Screenshots",
    body: "Only if your org publishes an approved policy and you acknowledge it; retained at most 7 days",
  },
  {
    title: "Applications & sites",
    body: "Foreground app name and browser window title/host while clocked in, only when the published policy enables tracking (not keystrokes or passwords)",
  },
  {
    title: "Device",
    body: "Enrolled tracker identity for sync and security",
  },
] as const;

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
      <div className="mb-6">
        <h1 className="page-title">What is collected</h1>
        <p className="page-subtitle">
          DreamPulse records attendance signals so your organization can verify time worked. It does not record
          keystrokes, passwords, or private chat content.
        </p>
      </div>
      <section className="panel max-w-2xl p-5">
        <div className="section-head">
          <h2 className="section-title">Signals we store</h2>
        </div>
        <ul className="space-y-2">
          {COLLECTED_ITEMS.map((item) => (
            <li key={item.title} className="rounded-lg border border-[color:var(--line)] px-4 py-3 text-sm">
              <strong>{item.title}</strong>
              <span className="text-[color:var(--muted)]"> — {item.body}</span>
            </li>
          ))}
        </ul>
      </section>
    </DashboardShell>
  );
}