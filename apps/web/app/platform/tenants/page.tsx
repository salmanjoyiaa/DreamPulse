"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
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
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <section className="panel overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-white/[0.03] text-[color:var(--muted)]">
            <tr>
              <th className="px-5 py-3 font-medium">Tenant</th>
              <th className="px-5 py-3 font-medium">Plan</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium">Seats</th>
              <th className="px-5 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {tenants.map((t) => (
              <tr key={t.id} className="border-t border-[color:var(--line)]">
                <td className="px-5 py-3">
                  <div className="font-medium">{t.name}</div>
                  <div className="text-xs text-[color:var(--muted)]">{t.slug}</div>
                </td>
                <td className="px-5 py-3">
                  <select
                    className="h-9 rounded-md border border-[color:var(--line)] bg-black/30 px-2"
                    value={t.plan_tier}
                    disabled={busyId === t.id}
                    onChange={(e) => void patch(t.id, { planTier: e.target.value })}
                  >
                    <option value="basic">basic</option>
                    <option value="pro">pro</option>
                    <option value="enterprise">enterprise</option>
                  </select>
                </td>
                <td className="px-5 py-3 capitalize">{t.status}</td>
                <td className="px-5 py-3">{t.employee_limit}</td>
                <td className="px-5 py-3 text-right">
                  <div className="flex justify-end gap-2">
                    {t.status !== "active" ? (
                      <button
                        type="button"
                        className="btn-primary text-xs"
                        disabled={busyId === t.id}
                        onClick={() => void patch(t.id, { status: "active" })}
                      >
                        Activate
                      </button>
                    ) : null}
                    {t.status !== "suspended" ? (
                      <button
                        type="button"
                        className="btn-ghost text-xs"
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
            {tenants.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-[color:var(--muted)]">
                  No tenants yet. Provision from Overview.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </DashboardShell>
  );
}
