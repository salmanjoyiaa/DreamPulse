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
      <section className="panel max-w-2xl p-6">
        <h1 className="text-lg font-semibold">Storage</h1>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          Screenshots land in the configured Supabase storage bucket with org-scoped paths. Byte-level dashboards are
          not instrumented yet — open the Supabase project for raw usage.
        </p>
      </section>
    </DashboardShell>
  );
}
