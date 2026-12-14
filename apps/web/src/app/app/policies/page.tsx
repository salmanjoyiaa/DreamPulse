import type { Metadata } from "next";
import { Chip, Panel, Progress, STATUS_TONE } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { PolicyFacts } from "@/components/policy-summary";
import { fmtDateTime, title } from "@/lib/labels";
import { requireArea } from "@/lib/session";
import { PolicyEditor } from "./policy-client";

export const metadata: Metadata = { title: "Policies" };

export default async function PoliciesPage() {
  const { supabase, company } = await requireArea("app", "/app/policies");
  const C = company.company_id;
  const [versions, acks, members] = await Promise.all([
    supabase.from("capture_policies").select("*").eq("company_id", C).order("version", { ascending: false }),
    supabase.from("policy_acknowledgements").select("policy_id").eq("company_id", C),
    supabase.from("memberships").select("user_id", { count: "exact", head: true }).eq("company_id", C).eq("status", "active"),
  ]);
  const all = versions.data ?? [];
  const active = all.find((p) => p.status === "active") ?? null;
  const open = all.find((p) => p.status === "draft" || p.status === "pending_approval") ?? null;
  const ackCount = new Map<string, number>();
  for (const a of acks.data ?? []) ackCount.set(a.policy_id, (ackCount.get(a.policy_id) ?? 0) + 1);
  const headcount = members.count ?? 0;
  const base = open ?? active;

  return (
    <>
      <PageHeader title="Capture policy" description="What the desktop app records, and when. Changes are reviewed by DreamPulse before they apply, and every employee is asked to read the new version." />
      <div className="grid gap-5 xl:grid-cols-[1.25fr_1fr]">
        <Panel
          title={open ? `Version ${open.version} · ${open.status === "draft" ? "draft" : "waiting for approval"}` : "Edit policy"}
          subtitle={open?.status === "pending_approval" ? `Sent ${fmtDateTime(open.submitted_at!, company.timezone)}. Withdraw it to make changes.` : open?.review_note ? `Last review: “${open.review_note}”` : "Saving creates a draft. Nothing changes for employees until it is approved."}
        >
          {base ? (
            <PolicyEditor
              companyId={C}
              draftId={open?.id ?? null}
              pending={open?.status === "pending_approval"}
              initial={{
                idle_warning_seconds: base.idle_warning_seconds, auto_break_seconds: base.auto_break_seconds, auto_resume: base.auto_resume, backdate_idle: base.backdate_idle, pause_on_lock: base.pause_on_lock,
                screenshots_enabled: base.screenshots_enabled, capture_interval_minutes: base.capture_interval_minutes, retention_days: base.retention_days, blur_by_default: base.blur_by_default,
                skip_private_windows: base.skip_private_windows, track_apps: base.track_apps, track_websites: base.track_websites, work_window_only: base.work_window_only,
                require_acknowledgement: base.require_acknowledgement, notify_on_admin_view: base.notify_on_admin_view,
              }}
            />
          ) : null}
        </Panel>
        <div className="space-y-5">
          <Panel title={active ? `Active · version ${active.version}` : "No active policy"} subtitle={active?.activated_at ? `Since ${fmtDateTime(active.activated_at, company.timezone)}` : undefined}>
            {active ? (
              <>
                <PolicyFacts policy={active} />
                <div className="mt-5 border-t border-border pt-4">
                  <div className="mb-2 flex justify-between text-sm">
                    <span className="text-muted">Read and acknowledged</span>
                    <span className="text-fg tabular">
                      {ackCount.get(active.id) ?? 0} of {headcount}
                    </span>
                  </div>
                  <Progress value={ackCount.get(active.id) ?? 0} max={headcount || 1} label="Acknowledgements" />
                </div>
              </>
            ) : (
              <p className="text-sm text-muted">Tracking stays off until a policy is approved.</p>
            )}
          </Panel>
          <Panel title="Version history">
            <ol className="space-y-3">
              {all.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-fg">
                    v{p.version}
                    <span className="ml-2 text-xs text-muted">{p.screenshots_enabled ? `captures every ${p.capture_interval_minutes}m` : "no captures"}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="text-xs text-faint">{fmtDateTime(p.activated_at ?? p.submitted_at ?? p.created_at, company.timezone)}</span>
                    <Chip tone={STATUS_TONE[p.status] ?? "neutral"}>{title(p.status)}</Chip>
                  </span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>
    </>
  );
}
