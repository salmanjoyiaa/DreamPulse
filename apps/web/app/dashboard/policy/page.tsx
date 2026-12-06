"use client";

import { useEffect, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { employeeNav } from "../../_lib/nav-groups";

type PolicyPayload = {
  policy?: {
    id: string;
    version_label?: string;
    versionLabel?: string;
    screenshots_enabled?: boolean;
    screenshotsEnabled?: boolean;
    retention_hours?: number;
  } | null;
  acknowledged?: boolean;
};

export default function EmployeePolicyPage() {
  const [payload, setPayload] = useState<PolicyPayload>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch("/api/policy");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Unable to load policy");
      return;
    }
    setPayload(data);
    setError(null);
  }

  useEffect(() => {
    void load();
  }, []);

  async function acknowledge() {
    setBusy(true);
    const res = await fetch("/api/policy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ policyVersionId: policy?.id }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Acknowledge failed");
      return;
    }
    await load();
  }

  const policy = payload.policy;
  const label = policy?.version_label || policy?.versionLabel || "Current policy";
  const shots = policy?.screenshots_enabled ?? policy?.screenshotsEnabled;

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace="My work"
      breadcrumb="My work / Policy & devices"
      profile={{ name: "Employee", role: "Employee" }}
      groups={employeeNav("policy")}
      role="employee"
    >
      {error ? <p className="mb-4 text-sm text-red-300">{error}</p> : null}
      <section className="panel max-w-2xl p-6">
        <h1 className="text-xl font-semibold">Policy & devices</h1>
        {!policy ? (
          <p className="mt-3 text-sm text-[color:var(--muted)]">
            Your organization has not published a capture policy yet. Screenshots stay off.
          </p>
        ) : (
          <>
            <p className="mt-3 text-sm text-[color:var(--muted)]">
              Version <strong className="text-white">{label}</strong>
              {" · "}
              Screenshots {shots ? "enabled" : "disabled"}
              {policy.retention_hours ? ` · ${policy.retention_hours}h retention` : ""}
            </p>
            {payload.acknowledged ? (
              <p className="mt-4 text-sm text-[color:var(--green)]">You have acknowledged this policy.</p>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => void acknowledge()}
                className="btn-primary mt-4 disabled:opacity-50"
              >
                Acknowledge policy
              </button>
            )}
          </>
        )}
      </section>
    </DashboardShell>
  );
}
