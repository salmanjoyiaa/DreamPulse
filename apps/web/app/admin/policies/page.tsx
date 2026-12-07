"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { DashboardShell } from "../../_components/dashboard-shell";
import { EmptyState, SkeletonBlock } from "../../_components/empty-state";
import { StatusBadge } from "../../_components/status-badge";
import { adminNav } from "../../_lib/nav-groups";

type Policy = {
  id: string;
  version_label: string;
  screenshots_enabled: boolean;
  screenshot_interval_seconds?: number;
  track_applications?: boolean;
  track_websites?: boolean;
  approved: boolean;
  retention_hours: number;
  idle_warning_seconds?: number;
  idle_auto_break_seconds?: number;
  created_at: string;
};

type Ack = {
  id: string;
  membership_id: string;
  policy_version_id: string;
  acknowledged_at: string;
};

function pickCurrentApproved(policies: Policy[]): Policy | null {
  return policies.find((p) => p.approved) ?? null;
}

export default function AdminPoliciesPage() {
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [acks, setAcks] = useState<Ack[]>([]);
  const [employeeCount, setEmployeeCount] = useState(0);
  const [versionLabel, setVersionLabel] = useState("");
  const [screenshotsEnabled, setScreenshotsEnabled] = useState(false);
  const [trackApplications, setTrackApplications] = useState(true);
  const [trackWebsites, setTrackWebsites] = useState(true);
  const [screenshotIntervalSeconds, setScreenshotIntervalSeconds] = useState("300");
  const [idleWarningSeconds, setIdleWarningSeconds] = useState("240");
  const [idleAutoBreakSeconds, setIdleAutoBreakSeconds] = useState("300");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const currentApproved = useMemo(() => pickCurrentApproved(policies), [policies]);

  const coverage = useMemo(() => {
    if (!currentApproved || employeeCount === 0) return null;
    const count = acks.filter((a) => a.policy_version_id === currentApproved.id).length;
    const pct = Math.round((count / employeeCount) * 100);
    return { count, total: employeeCount, pct };
  }, [acks, currentApproved, employeeCount]);

  const load = useCallback(async () => {
    setError(null);
    const [polRes, peopleRes] = await Promise.all([
      fetch("/api/admin/policies"),
      fetch("/api/admin/employees"),
    ]);
    const data = await polRes.json();
    const peopleData = await peopleRes.json();
    if (!polRes.ok) {
      setError(data.error || "Unable to load policies");
      setLoading(false);
      return;
    }
    setPolicies(data.policies || []);
    setAcks(data.acknowledgments || []);
    const employees = peopleData.employees || [];
    const active = employees.filter((e: { isActive?: boolean }) => e.isActive !== false);
    setEmployeeCount(active.length || employees.length || peopleData.count || 0);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/admin/policies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        versionLabel,
        screenshotsEnabled,
        trackApplications,
        trackWebsites,
        approved: true,
        screenshotIntervalSeconds: Number(screenshotIntervalSeconds) || 300,
        idleWarningSeconds: Number(idleWarningSeconds) || 240,
        idleAutoBreakSeconds: Number(idleAutoBreakSeconds) || 300,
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
      breadcrumb="Admin / Policies & devices"
      planBadge="Admin"
      profile={{ name: "Org admin", role: "Admin" }}
      groups={adminNav("policies")}
      actions={
        <>
          <button
            type="button"
            className="btn-ghost text-sm"
            onClick={() => void load()}
            disabled={loading || busy}
          >
            Refresh
          </button>
          <Link href="/admin/devices" className="btn-ghost text-sm">
            Devices
          </Link>
        </>
      }
    >
      {error ? <p className="mb-4 text-sm text-[color:var(--red)]">{error}</p> : null}
      <div className="mb-6">
        <h1 className="page-title">Policy versions</h1>
        <p className="page-subtitle">
          Capture and app/site tracking stay off until a published policy is acknowledged.
        </p>
      </div>

      {loading ? (
        <SkeletonBlock className="mb-6 h-20 max-w-xl" />
      ) : currentApproved ? (
        <section className="panel mb-6 max-w-2xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-[color:var(--muted)]">Current approved</p>
              <p className="mt-1 text-lg font-medium">{currentApproved.version_label}</p>
            </div>
            <div className="text-right text-sm">
              <StatusBadge status="approved" label="Live policy" />
              {coverage ? (
                <p className="mt-2 text-[color:var(--muted)]">
                  Acknowledged {coverage.count} / {coverage.total} ({coverage.pct}%)
                </p>
              ) : (
                <p className="mt-2 text-[color:var(--muted)]">No roster members to measure</p>
              )}
            </div>
          </div>
        </section>
      ) : (
        <div className="panel mb-6 max-w-2xl p-4 text-sm text-[color:var(--muted)]">
          No approved policy yet — publish and approve a version to go live.
        </div>
      )}

      <section className="panel max-w-2xl p-5">
        <h2 className="section-title">Publish new version</h2>
        <form onSubmit={onCreate} className="mt-4 space-y-3">
          <input
            className="dp-input"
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
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={trackApplications}
              onChange={(e) => setTrackApplications(e.target.checked)}
            />
            Track applications while clocked in
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={trackWebsites}
              onChange={(e) => setTrackWebsites(e.target.checked)}
            />
            Track sites from browser window titles
          </label>
          <div className="grid gap-2 sm:grid-cols-3">
            <label className="text-xs text-[color:var(--muted)]">
              Screenshot interval (sec)
              <input
                type="number"
                className="dp-input mt-1"
                min={60}
                value={screenshotIntervalSeconds}
                onChange={(e) => setScreenshotIntervalSeconds(e.target.value)}
              />
            </label>
            <label className="text-xs text-[color:var(--muted)]">
              Idle warning (sec)
              <input
                type="number"
                className="dp-input mt-1"
                min={30}
                value={idleWarningSeconds}
                onChange={(e) => setIdleWarningSeconds(e.target.value)}
              />
            </label>
            <label className="text-xs text-[color:var(--muted)]">
              Idle auto-break (sec)
              <input
                type="number"
                className="dp-input mt-1"
                min={30}
                value={idleAutoBreakSeconds}
                onChange={(e) => setIdleAutoBreakSeconds(e.target.value)}
              />
            </label>
          </div>
          <button type="submit" disabled={busy} className="btn-primary disabled:opacity-50">
            Publish policy
          </button>
        </form>
        <h3 className="section-title mt-8">History</h3>
        {loading ? (
          <div className="mt-4 space-y-2">
            <SkeletonBlock className="h-16" />
            <SkeletonBlock className="h-16" />
          </div>
        ) : policies.length === 0 ? (
          <div className="mt-4">
            <EmptyState title="No policy versions yet" description="Publish your first version above." />
          </div>
        ) : (
          <ul className="mt-4 space-y-2">
            {policies.map((p) => {
              const isCurrent = currentApproved?.id === p.id;
              return (
                <li
                  key={p.id}
                  className={`rounded-lg border px-3 py-3 text-sm ${
                    isCurrent ? "border-[color:var(--pulse)] bg-white/[0.03]" : "border-[color:var(--line)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">{p.version_label}</p>
                        <StatusBadge
                          status={p.approved ? "approved" : "pending"}
                          label={p.approved ? (isCurrent ? "Current approved" : "Approved") : "Draft"}
                        />
                      </div>
                      <p className="mt-1 text-xs text-[color:var(--muted)]">
                        Screenshots {p.screenshots_enabled ? "on" : "off"} · Apps{" "}
                        {p.track_applications ? "on" : "off"} · Sites {p.track_websites ? "on" : "off"} ·{" "}
                        {p.retention_hours}h retention
                        {typeof p.idle_warning_seconds === "number"
                          ? ` · idle warn ${p.idle_warning_seconds}s`
                          : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn-ghost text-xs"
                      disabled={busy}
                      onClick={() => void toggleApprove(p.id, !p.approved)}
                    >
                      {p.approved ? "Unapprove" : "Approve"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </DashboardShell>
  );
}