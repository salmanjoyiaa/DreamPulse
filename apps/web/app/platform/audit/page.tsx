"use client";

import { DashboardShell } from "../../_components/dashboard-shell";
import { platformNav } from "../_lib/nav";

export default function PlatformAuditPage() {
  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Platform"
      breadcrumb="Platform / Audit"
      planBadge="Superadmin"
      profile={{ name: "Platform", role: "Superadmin" }}
      groups={platformNav("audit")}
    >
      <div className="mb-6">
        <h1 className="page-title">Platform audit</h1>
        <p className="page-subtitle">Tenant lifecycle events stored in Supabase audit tables.</p>
      </div>

      <section className="panel max-w-2xl p-5">
        <h2 className="section-title">Event log</h2>
        <p className="mt-3 text-sm text-[color:var(--muted)]">
          Tenant create/update events are written to <code>audit_events</code>. A searchable console will land once
          volume warrants it — until then query Supabase for <code>platform.create_tenant</code> and{" "}
          <code>platform.update_tenant</code>.
        </p>
      </section>
    </DashboardShell>
  );
}