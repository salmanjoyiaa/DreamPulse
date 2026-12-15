import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PLANS } from "@dreampulse/config";
import { Avatar, Button, Chip, Panel, Progress, StatCard, STATUS_TONE } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { PolicyFacts } from "@/components/policy-summary";
import { bytes, money } from "@/lib/data/platform";
import { fmtDateTime, title } from "@/lib/labels";
import { requirePlatform } from "@/lib/session";
import { adminClient } from "@/lib/supabase/admin";
import { CompanyMenu } from "../companies-client";
import { AddAdminButton, FeatureSwitches } from "./company-controls";

export const metadata: Metadata = { title: "Company" };

export default async function CompanyDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase } = await requirePlatform(`/platform/companies/${id}`);
  const db = adminClient();
  const [{ data: all }, admins, policy, audit, extra] = await Promise.all([
    supabase.rpc("platform_companies"),
    supabase.rpc("platform_admins_list"),
    db.from("capture_policies").select("*").eq("company_id", id).in("status", ["active", "pending_approval"]).order("version", { ascending: false }),
    db.from("audit_log").select("id, action, actor_label, reason, created_at").eq("company_id", id).order("created_at", { ascending: false }).limit(12),
    db.from("companies").select("feature_overrides, plans(features)").eq("id", id).maybeSingle(),
  ]);
  const planFeatures = ((extra.data?.plans as { features: string[] } | null)?.features ?? []) as string[];
  const overrides = (extra.data?.feature_overrides ?? {}) as Record<string, boolean>;
  const c = (all ?? []).find((x) => x.id === id);
  if (!c) notFound();
  const active = (policy.data ?? []).find((p) => p.status === "active");
  const pending = (policy.data ?? []).find((p) => p.status === "pending_approval");
  const people = (admins.data ?? []).filter((a) => a.company_id === id);

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="mb-4 -ml-2">
        <Link href="/platform/companies">
          <ArrowLeft /> Companies
        </Link>
      </Button>
      <PageHeader
        title={
          <span className="flex items-center gap-4">
            <Avatar name={c.name} size={52} />
            {c.name}
          </span>
        }
        description={`${c.slug} · ${c.region} · ${c.timezone} · since ${fmtDateTime(c.created_at, "UTC")}`}
        actions={
          <>
            <Chip tone={STATUS_TONE[c.status] ?? "neutral"}>{title(c.status)}</Chip>
            <CompanyMenu company={{ id: c.id, name: c.name, status: c.status, plan: c.plan_id as "basic" | "pro" | "enterprise", seats: c.seat_limit, used: Number(c.seats_used) }} />
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2">
        <StatCard label="Plan" value={PLANS[c.plan_id as keyof typeof PLANS]?.name ?? c.plan_id} note={`${money(Number(c.mrr_cents))} per month`} />
        <StatCard label="Seats" value={Number(c.seats_used)} suffix={`/ ${c.seat_limit}`} note={`${c.seat_limit - Number(c.seats_used)} free`} />
        <StatCard label="Devices" value={Number(c.devices_online)} suffix={`/ ${c.devices_enrolled}`} note="online now" />
        <StatCard label="Capture storage" value={bytes(Number(c.storage_bytes))} note={c.last_active_at ? `Last activity ${fmtDateTime(c.last_active_at, "UTC")}` : "No activity yet"} />
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_1fr]">
        <Panel title={active ? `Capture policy v${active.version}` : "No active policy"} subtitle={pending ? `Version ${pending.version} is waiting for your review` : undefined} action={pending ? <Button asChild size="sm"><Link href="/platform/policies">Review</Link></Button> : null}>
          {active ? <PolicyFacts policy={active} /> : <p className="text-sm text-muted">Tracking stays off until a policy is approved.</p>}
        </Panel>
        <div className="space-y-5">
          <Panel title="Admins" subtitle={c.require_mfa ? "Two-step verification required" : "Two-step verification optional"} action={<AddAdminButton company={c.id} companyName={c.name} />}>
            <ul className="divide-y divide-border">
              {people.map((a) => (
                <li key={a.user_id} className="flex items-center justify-between gap-3 py-3">
                  <span className="flex items-center gap-3">
                    <Avatar name={a.full_name ?? a.email} size={32} />
                    <span>
                      <span className="block text-sm text-fg">
                        {a.full_name} {a.is_owner ? <span className="text-xs text-muted">· owner</span> : null}
                      </span>
                      <span className="block text-xs text-muted">{a.email}</span>
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="text-xs text-faint">{a.last_sign_in_at ? `signed in ${fmtDateTime(a.last_sign_in_at, "UTC")}` : "never signed in"}</span>
                    <Chip tone={a.mfa ? "success" : c.require_mfa ? "warning" : "neutral"}>{a.mfa ? "MFA on" : "No MFA"}</Chip>
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Seat use">
            <Progress value={Number(c.seats_used)} max={c.seat_limit} label="Seats used" />
            <p className="mt-2 text-xs text-muted">
              {c.seats_used} of {c.seat_limit} seats · owner {c.owner_name} ({c.owner_email})
            </p>
          </Panel>
        </div>
      </div>
      <Panel title="Features" subtitle={`${PLANS[c.plan_id as keyof typeof PLANS]?.name ?? c.plan_id} plan defaults, with changes for this company`} className="mt-5">
        <FeatureSwitches key={JSON.stringify(overrides)} company={c.id} plan={planFeatures} overrides={overrides} />
      </Panel>
      <Panel title="Recent audit entries" className="mt-5">
        <ul className="divide-y divide-border">
          {(audit.data ?? []).map((a) => (
            <li key={a.id} className="flex flex-col gap-1 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between">
              <span className="text-fg">
                {a.actor_label} <code className="ml-1 font-mono text-xs text-muted">{a.action}</code>
                {a.reason ? <span className="text-muted"> · “{a.reason}”</span> : null}
              </span>
              <span className="text-xs text-faint">{fmtDateTime(a.created_at, "UTC")}</span>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
