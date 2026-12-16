import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { Chip, EmptyState, Panel } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { PolicyFacts } from "@/components/policy-summary";
import { fmtDateTime } from "@/lib/labels";
import { requireArea } from "@/lib/session";

export const metadata: Metadata = { title: "What is collected" };

export default async function CollectedPage() {
  const { supabase, company } = await requireArea("me", "/me/collected");
  const { data: active } = await supabase.from("capture_policies").select("*").eq("company_id", company.company_id).eq("status", "active").maybeSingle();

  return (
    <>
      <PageHeader
        title="What is collected"
        description={`What ${company.company_name} records while you are clocked in. Everything recorded about you is visible to you in this dashboard.`}
        actions={company.monitoring_consent_at ? <Chip tone="success">Accepted {fmtDateTime(company.monitoring_consent_at, company.timezone)}</Chip> : null}
      />
      {!active ? (
        <Panel>
          <EmptyState icon={<ShieldCheck />} title="Only time is recorded" description="Your company has not turned on activity tracking. Only clock-in, breaks and clock-out are recorded." />
        </Panel>
      ) : (
        <Panel title="Your company’s tracking settings" subtitle={active.activated_at ? `Last changed ${fmtDateTime(active.activated_at, company.timezone)}` : undefined}>
          <PolicyFacts policy={active} />
        </Panel>
      )}
    </>
  );
}
