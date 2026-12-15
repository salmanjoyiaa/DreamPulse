import type { Metadata } from "next";
import { Chip, Panel, Progress } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { requireArea } from "@/lib/session";
import { SettingsForm } from "./settings-client";

export const metadata: Metadata = { title: "Settings" };

const REGION: Record<string, string> = { "eu-central": "EU (Frankfurt)", "us-east": "US East (Virginia)", "ap-southeast": "Asia Pacific (Singapore)" };

export default async function SettingsPage() {
  const { supabase, company } = await requireArea("app", "/app/settings");
  const C = company.company_id;
  const [row, plan, seats, storage] = await Promise.all([
    supabase.from("companies").select("name, slug, timezone, require_mfa, region, billing, storage_limit_gb, created_at").eq("id", C).single(),
    supabase.from("plans").select("*").eq("id", company.plan_id).maybeSingle(),
    supabase.from("memberships").select("user_id", { count: "exact", head: true }).eq("company_id", C).eq("status", "active"),
    supabase.from("captures").select("bytes").eq("company_id", C).is("deleted_at", null).not("bytes", "is", null).limit(1000),
  ]);
  const c = row.data!;
  const used = (storage.data ?? []).reduce((s, x) => s + Number(x.bytes ?? 0), 0);
  const zones = Intl.supportedValuesOf("timeZone");

  return (
    <>
      <PageHeader title="Settings" description="Company details and security" />
      <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <Panel title="Company">
          <SettingsForm companyId={C} isOwner={company.is_owner} zones={zones} initial={{ name: c.name, timezone: c.timezone, require_mfa: c.require_mfa }} />
        </Panel>
        <div className="space-y-5">
          <Panel title="Plan" action={<Chip tone="primary">{plan.data?.name ?? company.plan_id}</Chip>}>
            <div>
              <div className="mb-1.5 flex justify-between text-sm">
                <span className="text-muted">Seats</span>
                <span className="text-fg tabular">
                  {seats.count ?? 0} of {company.seat_limit}
                </span>
              </div>
              <Progress value={seats.count ?? 0} max={company.seat_limit} tone={(seats.count ?? 0) >= company.seat_limit ? "amber" : "gradient"} label="Seats used" />
            </div>
            <div className="mt-4">
              <div className="mb-1.5 flex justify-between text-sm">
                <span className="text-muted">Capture storage</span>
                <span className="text-fg tabular">
                  {(used / 1024 ** 2).toFixed(1)} MB of {c.storage_limit_gb} GB
                </span>
              </div>
              <Progress value={used} max={c.storage_limit_gb * 1024 ** 3} label="Storage used" />
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
              <dt className="text-muted">Billing</dt>
              <dd className="text-right text-fg">{c.billing.startsWith("annual") ? "Annual invoice" : "Monthly invoice"}</dd>
              <dt className="text-muted">Data region</dt>
              <dd className="text-right text-fg">{REGION[c.region] ?? c.region}</dd>
              <dt className="text-muted">Company code</dt>
              <dd className="text-right font-mono text-fg">{c.slug}</dd>
            </dl>
            <p className="mt-5 text-xs text-faint">To change seats or plan, contact DreamPulse support. Plans are managed by the platform team.</p>
          </Panel>
        </div>
      </div>
    </>
  );
}
