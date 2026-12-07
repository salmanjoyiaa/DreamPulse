"use client";

import { DashboardShell } from "../../_components/dashboard-shell";
import { platformNav } from "../_lib/nav";

export default function PlatformStoragePage() {
  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Platform"
      breadcrumb="Platform / Storage"
      planBadge="Superadmin"
      profile={{ name: "Platform", role: "Superadmin" }}
      groups={platformNav("storage")}
    >
      <div className="mb-6">
        <h1 className="page-title">Storage</h1>
        <p className="page-subtitle">Screenshot buckets and org-scoped paths — byte dashboards not wired yet.</p>
      </div>

      <section className="panel max-w-2xl p-5">
        <h2 className="section-title">Screenshots</h2>
        <p className="mt-3 text-sm text-[color:var(--muted)]">
          Screenshots land in the configured Supabase storage bucket with org-scoped paths. Byte-level dashboards are
          not instrumented yet — open the Supabase project for raw usage.
        </p>
      </section>
    </DashboardShell>
  );
}