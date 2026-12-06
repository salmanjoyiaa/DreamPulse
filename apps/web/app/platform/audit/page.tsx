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
      <section className="panel max-w-2xl p-6">
        <h1 className="text-lg font-semibold">Platform audit</h1>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          Tenant create/update events are written to <code>audit_events</code>. A searchable console will land once
          volume warrants it — until then query Supabase for <code>platform.create_tenant</code> and{" "}
          <code>platform.update_tenant</code>.
        </p>
      </section>
    </DashboardShell>
  );
}
