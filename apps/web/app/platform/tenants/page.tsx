"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { EmptyState } from "../../_components/empty-state";
import { StatusBadge } from "../../_components/status-badge";
import { platformNav } from "../_lib/nav";

type Tenant = {
  id: string;
  name: string;
  slug: string | null;
  plan_tier: string;
  status: string;
  employee_limit: number;
  created_at: string;
};

export default function PlatformTenantsPage() {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/platform/tenants");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to load tenants");
      return;
    }
    setTenants(data.tenants || []);
    setError(null);
  }

  useEffect(() => {
    void load();
  }, []);

  async function patch(id: string, body: Record<string, unknown>) {
    setBusyId(id);
    const res = await fetch("/api/platform/tenants", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...body }),
    });
    setBusyId(null);
    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Update failed");
      return;
    }
    await load();
  }

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Platform"
      breadcrumb="Platform / Tenants"
      planBadge="Superadmin"
      profile={{ name: "Platform", role: "Superadmin" }}
      groups={platformNav("tenants")}
      actions={
        <Link href="/platform" className="btn-ghost text-sm">
          Provision
        </Link>
      }
    >
      {error ? <p className="mb-4 text-sm text-[color:var(--red)]">{error}</p> : null}

      <div className="mb-6">
        <h1 className="page-title">Tenants</h1>
        <p className="page-subtitle">Change plan tier, activate, or suspend organizations.</p>
      </div>

      <section className="panel overflow-hidden">
        {tenants.length === 0 ? (
          <EmptyState
            title="No tenants yet"
            description="Provision your first organization from the overview."
            actionHref="/platform"
            actionLabel="Go to overview"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="dp-table">
              <thead>
                <tr>
                  <th>Tenant</th>
                  <th>Plan</th>
                  <th>Status</th>
                  <th>Seats</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {tenants.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <div className="font-medium">{t.name}</div>
                      <div className="text-xs text-[color:var(--muted)]">{t.slug}</div>
                    </td>
                    <td>
                      <select
                        className="dp-input h-9 w-auto min-w-[7rem] py-0"
                        value={t.plan_tier}
                        disabled={busyId === t.id}
                        onChange={(e) => void patch(t.id, { planTier: e.target.value })}
                      >
                        <option value="basic">basic</option>
                        <option value="pro">pro</option>
                        <option value="enterprise">enterprise</option>
                      </select>
                    </td>
                    <td>
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="tabular-nums">{t.employee_limit}</td>
                    <td className="text-right">
                      <div className="flex justify-end gap-2">
                        {t.status !== "active" ? (
                          <button
                            type="button"
                            className="btn-primary text-xs disabled:opacity-50"
                            disabled={busyId === t.id}
                            onClick={() => void patch(t.id, { status: "active" })}
                          >
                            Activate
                          </button>
                        ) : null}
                        {t.status !== "suspended" ? (
                          <button
                            type="button"
                            className="btn-ghost text-xs disabled:opacity-50"
                            disabled={busyId === t.id}
                            onClick={() => void patch(t.id, { status: "suspended" })}
                          >
                            Suspend
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </DashboardShell>
  );
}