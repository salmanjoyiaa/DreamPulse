import type { Metadata } from "next";
import { KeyRound } from "lucide-react";
import { Chip, EmptyState, Panel, STATUS_TONE } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { CancelRequest } from "@/components/cancel-request";
import { PRIVACY_LABEL, REQUEST_LABEL, fmtDateTime } from "@/lib/labels";
import { requireArea } from "@/lib/session";
import { PrivacyRequestButton } from "./privacy-form";

export const metadata: Metadata = { title: "Privacy requests" };

export default async function PrivacyPage() {
  const { session, supabase, company } = await requireArea("me", "/me/privacy");
  const { data } = await supabase.from("privacy_requests").select("*").eq("company_id", company.company_id).eq("user_id", session.user_id).order("created_at", { ascending: false });
  return (
    <>
      <PageHeader title="Privacy requests" description="Ask for a copy of your data, or for data to be deleted. Every decision is recorded." actions={<PrivacyRequestButton companyId={company.company_id} />} />
      <Panel>
        {(data ?? []).length === 0 ? (
          <EmptyState icon={<KeyRound />} title="No privacy requests" description="You can ask for an export of everything DreamPulse holds about you at any time." />
        ) : (
          <ul className="divide-y divide-border">
            {(data ?? []).map((r) => (
              <li key={r.id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm text-fg">{PRIVACY_LABEL[r.kind] ?? r.kind}</p>
                  <p className="mt-0.5 text-xs text-muted">{r.reason}</p>
                  {r.response ? <p className="mt-1 text-xs text-fg">Response: {r.response}</p> : null}
                  <p className="mt-0.5 text-xs text-faint">{fmtDateTime(r.created_at, company.timezone)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Chip tone={STATUS_TONE[r.status] ?? "neutral"}>{REQUEST_LABEL[r.status] ?? r.status}</Chip>
                  {r.status === "pending" ? <CancelRequest table="privacy_requests" id={r.id} /> : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
