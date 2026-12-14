import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { Avatar, Chip, EmptyState, Panel } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { fmtDateTime } from "@/lib/labels";
import { requirePlatform } from "@/lib/session";
import { adminClient } from "@/lib/supabase/admin";
import { PolicyReview } from "./policies-client";

export const metadata: Metadata = { title: "Policy reviews" };

function diff(label: string, before: unknown, after: unknown) {
  return before === after ? null : { label, before: String(before ?? "—"), after: String(after) };
}

export default async function PolicyReviews() {
  const { supabase } = await requirePlatform("/platform/policies");
  const { data: pending } = await supabase.rpc("pending_policy_reviews");
  const ids = (pending ?? []).map((p) => p.company_id);
  const { data: actives } = ids.length ? await adminClient().from("capture_policies").select("*").in("company_id", ids).eq("status", "active") : { data: [] };
  const { data: full } = ids.length ? await adminClient().from("capture_policies").select("*").in("id", (pending ?? []).map((p) => p.policy_id)) : { data: [] };
  const activeOf = new Map((actives ?? []).map((a) => [a.company_id, a]));
  const fullOf = new Map((full ?? []).map((a) => [a.id, a]));
  const yes = (b: boolean) => (b ? "on" : "off");

  return (
    <>
      <PageHeader title="Policy reviews" description="Companies cannot turn on or change screenshots without your approval. Check the change is proportionate before approving." />
      {(pending ?? []).length === 0 ? (
        <Panel>
          <EmptyState icon={<ShieldCheck />} title="Nothing to review" description="New capture policy versions appear here when a company sends one." />
        </Panel>
      ) : (
        <ul className="space-y-4">
          {(pending ?? []).map((p) => {
            const a = activeOf.get(p.company_id);
            const n = fullOf.get(p.policy_id)!;
            const changes = [
              diff("Screenshots", a ? yes(a.screenshots_enabled) : undefined, yes(n.screenshots_enabled)),
              diff("Capture interval", a ? `${a.capture_interval_minutes} min` : undefined, `${n.capture_interval_minutes} min`),
              diff("Retention", a ? `${a.retention_days} days` : undefined, `${n.retention_days} days`),
              diff("Blur for admins", a ? yes(a.blur_by_default) : undefined, yes(n.blur_by_default)),
              diff("Notify on admin view", a ? yes(a.notify_on_admin_view) : undefined, yes(n.notify_on_admin_view)),
              diff("App names", a ? yes(a.track_apps) : undefined, yes(n.track_apps)),
              diff("Website domains", a ? yes(a.track_websites) : undefined, yes(n.track_websites)),
              diff("Only while clocked in", a ? yes(a.work_window_only) : undefined, yes(n.work_window_only)),
              diff("Idle warning", a ? `${a.idle_warning_seconds / 60} min` : undefined, `${n.idle_warning_seconds / 60} min`),
              diff("Auto-break", a ? `${a.auto_break_seconds / 60} min` : undefined, `${n.auto_break_seconds / 60} min`),
            ].filter(Boolean) as { label: string; before: string; after: string }[];
            const sensitive = n.screenshots_enabled && (!a?.screenshots_enabled || n.capture_interval_minutes < (a?.capture_interval_minutes ?? 99) || !n.blur_by_default || !n.notify_on_admin_view);
            return (
              <li key={p.policy_id} className="card p-6">
                <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex min-w-0 gap-4">
                    <Avatar name={p.company_name} size={44} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-fg">{p.company_name}</p>
                        <Chip tone="warning">Version {p.version}</Chip>
                        {sensitive ? <Chip tone="danger">More intrusive</Chip> : null}
                      </div>
                      <p className="mt-0.5 text-sm text-muted">Sent {fmtDateTime(p.submitted_at, "UTC")}{a ? ` · replaces v${a.version}` : " · first policy"}</p>
                      <table className="mt-4 text-sm">
                        <caption className="sr-only">Changes in version {p.version}</caption>
                        <tbody>
                          {changes.map((c) => (
                            <tr key={c.label}>
                              <th scope="row" className="py-1 pr-6 text-left font-normal text-muted">{c.label}</th>
                              <td className="py-1 pr-3 text-faint line-through">{c.before}</td>
                              <td className="py-1 text-fg">{c.after}</td>
                            </tr>
                          ))}
                          {changes.length === 0 ? (
                            <tr>
                              <td className="py-1 text-muted">No setting differs from the active version.</td>
                            </tr>
                          ) : null}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  <PolicyReview id={p.policy_id} company={p.company_name} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
