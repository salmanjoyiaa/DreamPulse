"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DashboardShell } from "../_components/dashboard-shell";
import { platformNav } from "./_lib/nav";

type Tenant = {
  id: string;
  name: string;
  slug: string | null;
  plan_tier: string;
  status: string;
  employee_limit: number;
  created_at: string;
};

export default function PlatformPage() {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [newRequests, setNewRequests] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    name: "",
    slug: "",
    planTier: "basic",
    adminEmail: "",
    adminFullName: "",
    adminPassword: "",
    adminGender: "prefer_not_to_say",
  });

  async function load() {
    const [tenantsRes, requestsRes] = await Promise.all([
      fetch("/api/platform/tenants"),
      fetch("/api/platform/contact-requests?status=new"),
    ]);
    const data = await tenantsRes.json();
    const requests = await requestsRes.json();
    if (!tenantsRes.ok) {
      setError(data.error || data.message || "Unable to load tenants");
      return;
    }
    setTenants(data.tenants || []);
    setNewRequests(requests.newCount || 0);
    setError(null);
  }

  useEffect(() => {
    void load();
  }, []);

  async function createTenant(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/platform/tenants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(typeof data.error === "string" ? data.error : "Create failed");
      return;
    }
    setForm({
      name: "",
      slug: "",
      planTier: "basic",
      adminEmail: "",
      adminFullName: "",
      adminPassword: "",
      adminGender: "prefer_not_to_say",
    });
    await load();
  }

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Platform console"
      breadcrumb="Platform / Overview"
      planBadge="Superadmin"
      profile={{ name: "Platform admin", role: "Super admin" }}
      groups={platformNav("overview", newRequests)}
    >
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}

      <div className="grid gap-3 md:grid-cols-5">
        <Link href="/platform/tenants" className="panel block p-4 transition hover:border-[color:var(--pulse)]/40">
          <p className="text-xs text-[color:var(--muted)]">Tenants</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums">{tenants.length}</p>
        </Link>
        <Kpi label="Active" value={String(tenants.filter((t) => t.status === "active").length)} />
        <Kpi label="Onboarding" value={String(tenants.filter((t) => t.status === "onboarding").length)} />
        <Kpi label="Suspended" value={String(tenants.filter((t) => t.status === "suspended").length)} />
        <Link href="/platform/requests" className="panel block p-4 transition hover:border-[color:var(--pulse)]/40">
          <p className="text-xs text-[color:var(--muted)]">New pricing requests</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-[color:var(--pulse)]">{newRequests}</p>
        </Link>
      </div>

      <section className="panel mt-6 p-5">
        <h2 className="text-lg font-semibold">Create organization</h2>
        <p className="mt-1 text-sm text-[color:var(--muted)]">
          Assign a plan and issue org admin email + password. No billing checkout.
        </p>
        <form onSubmit={createTenant} className="mt-4 grid gap-3 md:grid-cols-2">
          <input
            className="h-10 rounded-md border border-[color:var(--line)] bg-black/30 px-3"
            placeholder="Company name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
          <input
            className="h-10 rounded-md border border-[color:var(--line)] bg-black/30 px-3"
            placeholder="slug-lowercase"
            value={form.slug}
            onChange={(e) => setForm({ ...form, slug: e.target.value })}
            required
          />
          <select
            className="h-10 rounded-md border border-[color:var(--line)] bg-black/30 px-3"
            value={form.planTier}
            onChange={(e) => setForm({ ...form, planTier: e.target.value })}
          >
            <option value="basic">Basic</option>
            <option value="pro">Pro</option>
            <option value="enterprise">Enterprise</option>
          </select>
          <input
            className="h-10 rounded-md border border-[color:var(--line)] bg-black/30 px-3"
            placeholder="Admin full name"
            value={form.adminFullName}
            onChange={(e) => setForm({ ...form, adminFullName: e.target.value })}
            required
          />
          <input
            type="email"
            className="h-10 rounded-md border border-[color:var(--line)] bg-black/30 px-3"
            placeholder="Admin email"
            value={form.adminEmail}
            onChange={(e) => setForm({ ...form, adminEmail: e.target.value })}
            required
          />
          <input
            type="password"
            className="h-10 rounded-md border border-[color:var(--line)] bg-black/30 px-3"
            placeholder="Admin password"
            value={form.adminPassword}
            onChange={(e) => setForm({ ...form, adminPassword: e.target.value })}
            required
            minLength={8}
          />
          <select
            className="h-10 rounded-md border border-[color:var(--line)] bg-black/30 px-3"
            value={form.adminGender}
            onChange={(e) => setForm({ ...form, adminGender: e.target.value })}
          >
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="prefer_not_to_say">Prefer not to say</option>
          </select>
          <button type="submit" disabled={busy} className="btn-primary disabled:opacity-50">
            {busy ? "Creating…" : "Create org + admin"}
          </button>
        </form>
      </section>

      <section className="panel mt-6 overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[color:var(--line)] text-[color:var(--muted)]">
            <tr>
              <th className="px-4 py-3">Tenant</th>
              <th className="px-4 py-3">Plan</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Limit</th>
            </tr>
          </thead>
          <tbody>
            {tenants.map((t) => (
              <tr key={t.id} className="border-b border-[color:var(--line)]/60">
                <td className="px-4 py-3">
                  <div className="font-medium">{t.name}</div>
                  <div className="text-xs text-[color:var(--muted)]">{t.slug}</div>
                </td>
                <td className="px-4 py-3 capitalize">{t.plan_tier}</td>
                <td className="px-4 py-3 capitalize">{t.status}</td>
                <td className="px-4 py-3">{t.employee_limit}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </DashboardShell>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="panel p-4">
      <p className="text-xs text-[color:var(--muted)]">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}
