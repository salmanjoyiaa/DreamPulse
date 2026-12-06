"use client";

import { DashboardShell } from "../../_components/dashboard-shell";
import { platformNav } from "../_lib/nav";

const PLANS = [
  {
    tier: "basic",
    features: ["Attendance & pulses", "People & teams", "Leave approvals", "7-day retention when capture is on"],
  },
  {
    tier: "pro",
    features: ["Everything in basic", "Projects", "Shifts", "Screenshots (policy-gated)"],
  },
  {
    tier: "enterprise",
    features: ["Everything in pro", "Higher seat limits", "Priority provisioning"],
  },
];

export default function PlatformPlansPage() {
  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Platform"
      breadcrumb="Platform / Plans"
      planBadge="Superadmin"
      profile={{ name: "Platform", role: "Superadmin" }}
      groups={platformNav("plans")}
    >
      <div className="grid gap-4 md:grid-cols-3">
        {PLANS.map((plan) => (
          <article key={plan.tier} className="panel p-5">
            <h2 className="text-lg font-semibold capitalize">{plan.tier}</h2>
            <ul className="mt-4 space-y-2 text-sm text-[color:var(--muted)]">
              {plan.features.map((f) => (
                <li key={f}>· {f}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>
      <p className="mt-6 text-sm text-[color:var(--muted)]">Billing is contact-for-pricing — no Stripe in this build.</p>
    </DashboardShell>
  );
}
