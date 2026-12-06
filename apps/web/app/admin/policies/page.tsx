"use client";

import { FormEvent, useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { adminNav } from "../../_lib/nav-groups";

type Policy = {
  id: string;
  version_label: string;
  screenshots_enabled: boolean;
  approved: boolean;
  retention_hours: number;
  created_at: string;
};

export default function AdminPoliciesPage() {
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [versionLabel, setVersionLabel] = useState("");
  const [screenshotsEnabled, setScreenshotsEnabled] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch("/api/admin/policies");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to load policies");
      return;
    }
    setPolicies(data.policies || []);
    setError(null);
  }

  useEffect(() => {
    void load();
  }, []);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/admin/policies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        versionLabel,
        screenshotsEnabled,
        approved: true,
      }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Publish failed");
      return;
    }
    setVersionLabel("");
    await load();
  }

  async function toggleApprove(id: string, approved: boolean) {
    const res = await fetch("/api/admin/policies", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, approved }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Update failed");
      return;
    }
    await load();
  }

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="Organization"
      breadcrumb="Security / Policies"
      planBadge="Admin"
      profile={{ name: "Org admin", role: "Admin" }}
      groups={adminNav("policies")}
    >
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <section className="panel max-w-2xl p-5">
        <h1 className="text-lg font-semibold">Policy versions</h1>
        <p className="mt-1 text-sm text-[color:var(--muted)]">
          Capture stays off until a published policy is acknowledged by the employee.
        </p>
        <form onSubmit={onCreate} className="mt-4 space-y-3">
          <input
            className="h-10 w-full rounded-md border border-[color:var(--line)] bg-black/30 px-3"
            placeholder="Version label (e.g. 2026-Q1)"
            value={versionLabel}
            onChange={(e) => setVersionLabel(e.target.value)}
            required
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={screenshotsEnabled}
              onChange={(e) => setScreenshotsEnabled(e.target.checked)}
            />
            Enable screenshots (max 7-day retention)
          </label>
          <button type="submit" disabled={busy} className="btn-primary disabled:opacity-50">
            Publish policy
          </button>
        </form>
        <ul className="mt-6 space-y-2">
          {policies.map((p) => (
            <li key={p.id} className="rounded-lg border border-[color:var(--line)] px-3 py-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium">{p.version_label}</p>
                  <p className="text-xs text-[color:var(--muted)]">
                    Screenshots {p.screenshots_enabled ? "on" : "off"} · {p.retention_hours}h retention ·{" "}
                    {p.approved ? "approved" : "draft"}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-ghost text-xs"
                  onClick={() => toggleApprove(p.id, !p.approved)}
                >
                  {p.approved ? "Unapprove" : "Approve"}
                </button>
              </div>
            </li>
          ))}
          {policies.length === 0 ? (
            <li className="text-sm text-[color:var(--muted)]">No policy versions yet.</li>
          ) : null}
        </ul>
      </section>
    </DashboardShell>
  );
}
