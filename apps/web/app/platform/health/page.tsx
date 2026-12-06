"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { platformNav } from "../_lib/nav";

export default function PlatformHealthPage() {
  const [tenantsOk, setTenantsOk] = useState<boolean | null>(null);

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/platform/tenants");
      setTenantsOk(res.ok);
    })();
  }, []);

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Platform"
      breadcrumb="Platform / System health"
      planBadge="Superadmin"
      profile={{ name: "Platform", role: "Superadmin" }}
      groups={platformNav("health")}
    >
      <div className="grid gap-4 md:grid-cols-3">
        <article className="panel p-5">
          <p className="text-xs text-[color:var(--muted)]">Tenants API</p>
          <p className="mt-2 text-2xl font-semibold">
            {tenantsOk === null ? "…" : tenantsOk ? "Reachable" : "Error"}
          </p>
        </article>
        <article className="panel p-5">
          <p className="text-xs text-[color:var(--muted)]">Auth</p>
          <p className="mt-2 text-2xl font-semibold">Supabase</p>
          <p className="mt-1 text-xs text-[color:var(--muted)]">Email + password · magic link invites</p>
        </article>
        <article className="panel p-5">
          <p className="text-xs text-[color:var(--muted)]">Capture retention</p>
          <p className="mt-2 text-2xl font-semibold">7 days</p>
          <p className="mt-1 text-xs text-[color:var(--muted)]">Hard cap on screenshot storage</p>
        </article>
      </div>
      <p className="mt-6 text-sm text-[color:var(--muted)]">
        Uptime percentages are omitted until production probes are instrumented.
      </p>
    </DashboardShell>
  );
}
