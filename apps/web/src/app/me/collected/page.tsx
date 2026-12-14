import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { Chip, EmptyState, Panel } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { PolicyFacts } from "@/components/policy-summary";
import { fmtDateTime } from "@/lib/labels";
import { requireArea } from "@/lib/session";
import { AcknowledgeButton } from "./acknowledge";

export const metadata: Metadata = { title: "What is collected" };

export default async function CollectedPage() {
  const { session, supabase, company } = await requireArea("me", "/me/collected");
  const C = company.company_id;
  const [policies, acks] = await Promise.all([
    supabase.from("capture_policies").select("*").eq("company_id", C).in("status", ["active", "retired"]).order("version", { ascending: false }),
    supabase.from("policy_acknowledgements").select("policy_id, acknowledged_at").eq("company_id", C).eq("user_id", session.user_id),
  ]);
  const active = (policies.data ?? []).find((p) => p.status === "active");
  const ackOf = new Map((acks.data ?? []).map((a) => [a.policy_id, a.acknowledged_at]));
  const ackedActive = active ? ackOf.get(active.id) : undefined;

  return (
    <>
      <PageHeader
        title="What is collected"
        description={`The exact rules ${company.company_name} uses. Approved by DreamPulse before they take effect.`}
        actions={active ? <Chip tone="success">Policy v{active.version} active</Chip> : null}
      />
      {!active ? (
        <Panel>
          <EmptyState icon={<ShieldCheck />} title="No policy yet" description="Your company has not published a tracking policy. Only clock-in, breaks and clock-out are recorded." />
        </Panel>
      ) : (
        <>
          <Panel
            title={`Capture policy v${active.version}`}
            subtitle={active.activated_at ? `In effect since ${fmtDateTime(active.activated_at, company.timezone)}` : undefined}
            action={
              ackedActive ? (
                <Chip tone="success">Acknowledged {fmtDateTime(ackedActive, company.timezone)}</Chip>
              ) : active.require_acknowledgement ? (
                <AcknowledgeButton policyId={active.id} />
              ) : null
            }
          >
            <PolicyFacts policy={active} />
          </Panel>
          <Panel title="Policy history" className="mt-5">
            <ul className="divide-y divide-border">
              {(policies.data ?? []).map((p) => (
                <li key={p.id} className="flex items-center justify-between py-3 text-sm">
                  <span className="text-fg">
                    Version {p.version} <span className="text-muted">· captures {p.screenshots_enabled ? `every ${p.capture_interval_minutes} min` : "off"}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    {p.status === "active" ? <Chip tone="success">Current</Chip> : <Chip tone="neutral">Retired</Chip>}
                    {ackOf.has(p.id) ? <span className="text-xs text-muted">Acknowledged</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        </>
      )}
    </>
  );
}
