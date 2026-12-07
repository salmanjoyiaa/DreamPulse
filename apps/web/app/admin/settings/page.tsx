"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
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

function pickActivePolicy(policies: Policy[]): Policy | null {
  if (policies.length === 0) return null;
  const approved = policies.find((p) => p.approved);
  return approved ?? policies[0];
}

function formatRetentionHours(hours: number) {
  if (hours >= 24 && hours % 24 === 0) return `${hours / 24} days`;
  return `${hours} hours`;
}

function formatSeconds(seconds: number | undefined, fallback: string) {
  if (typeof seconds !== "number" || Number.isNaN(seconds)) return fallback;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

function onOff(enabled: boolean | undefined) {
  return enabled ? "On" : "Off";
}

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [profile, setProfile] = useState({ name: "Org admin", role: "Admin" });
  const [workspace, setWorkspace] = useState("Organization");
  const [planLine, setPlanLine] = useState<string | null>(null);
  const [seatsLine, setSeatsLine] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const [meRes, polRes] = await Promise.all([fetch("/api/me"), fetch("/api/admin/policies")]);
    if (meRes.ok) {
      const me = await meRes.json();
      setProfile({
        name: me.profile?.full_name || me.user?.email || "Org admin",
        role: me.role || "admin",
      });
      setWorkspace(me.organization?.name || "Organization");
      const org = me.organization;
      if (org) {
        setPlanLine(`${org.planTier || "basic"} · ${org.status || "active"}`);
        const limit = org.employeeLimit;
        const used = org.activeSeatCount ?? 0;
        setSeatsLine(
          typeof limit === "number" && limit > 0
            ? `${used} / ${limit} active seats`
            : `${used} active seats`,
        );
      } else {
        setPlanLine(null);
        setSeatsLine(null);
      }
    }
    const polBody = await polRes.json();
    if (!polRes.ok) {
      setError(polBody.error || "Unable to load policies");
      setPolicy(null);
      setLoading(false);
      return;
    }
    const policies = (polBody.policies || []) as Policy[];
    setPolicy(pickActivePolicy(policies));
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const idleLine = useMemo(() => {
    if (!policy) return null;
    const warn = formatSeconds(policy.idle_warning_seconds, "4m");
    const brk = formatSeconds(policy.idle_auto_break_seconds, "5m");
    return `${warn} warning / ${brk} auto-break`;
  }, [policy]);

  return (
    <DashboardShell
      brand="DreamPulse"
      workspace={workspace}
      breadcrumb="Administration / Settings"
      planBadge="Admin"
      profile={profile}
      groups={adminNav("settings")}
      role="admin"
      actions={
        <button type="button" className="btn-ghost text-sm" onClick={() => void load()} disabled={loading}>
          Refresh
        </button>
      }
    >
      {error ? <p className="mb-4 text-sm text-[color:var(--red)]">{error}</p> : null}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">Organization settings</h1>
          <p className="page-subtitle">
            Live policy defaults and plan capacity from your published configuration.
          </p>
        </div>
        <Link href="/admin/policies" className="btn-primary text-sm">
          Edit policies
        </Link>
      </div>

      {loading ? (
        <section className="grid gap-4 md:grid-cols-2">
          <SkeletonBlock className="h-28" />
          <SkeletonBlock className="h-28" />
          <SkeletonBlock className="h-28" />
          <SkeletonBlock className="h-28" />
        </section>
      ) : !policy ? (
        <EmptyState
          title="No policy published yet"
          description="Tracking and capture settings appear here once you publish a policy version."
          actionHref="/admin/policies"
          actionLabel="Go to policies"
        />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-[color:var(--muted)]">Active policy</span>
            <span className="font-medium">{policy.version_label}</span>
            <StatusBadge
              status={policy.approved ? "approved" : "pending"}
              label={policy.approved ? "Approved" : "Draft (latest)"}
            />
          </div>
          <section className="grid gap-4 md:grid-cols-2">
            <SettingCard
              title="Screenshot retention"
              value={formatRetentionHours(policy.retention_hours)}
              detail={
                policy.screenshots_enabled
                  ? `Interval ${formatSeconds(policy.screenshot_interval_seconds, "5m")}`
                  : "Screenshots disabled"
              }
            />
            <SettingCard title="Idle warning / auto break" value={idleLine || "—"} />
            <SettingCard
              title="Track applications"
              value={onOff(policy.track_applications)}
            />
            <SettingCard title="Track sites" value={onOff(policy.track_websites)} />
            <SettingCard
              title="Screenshots"
              value={onOff(policy.screenshots_enabled)}
            />
            {planLine ? (
              <SettingCard title="Plan" value={planLine} detail={seatsLine || undefined} />
            ) : (
              <SettingCard title="Seats" value={seatsLine || "—"} />
            )}
          </section>
        </>
      )}
    </DashboardShell>
  );
}

function SettingCard({
  title,
  value,
  detail,
}: {
  title: string;
  value: string;
  detail?: string;
}) {
  return (
    <div className="panel p-4">
      <p className="section-title text-[color:var(--muted)]">{title}</p>
      <p className="mt-2 text-lg">{value}</p>
      {detail ? <p className="mt-1 text-xs text-[color:var(--muted)]">{detail}</p> : null}
    </div>
  );
}