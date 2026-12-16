import type { Metadata } from "next";
import { Chip, Panel } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { PolicyFacts } from "@/components/policy-summary";
import { fmtDateTime } from "@/lib/labels";
import { companyFeatures, requireArea } from "@/lib/session";
import { PolicyEditor } from "./policy-client";

export const metadata: Metadata = { title: "Tracking settings" };

export default async function PoliciesPage() {
  const { supabase, company } = await requireArea("app", "/app/policies");
  const C = company.company_id;
  const [versions, consents, features] = await Promise.all([
    supabase.from("capture_policies").select("*").eq("company_id", C).in("status", ["active", "retired"]).order("version", { ascending: false }).limit(12),
    supabase.from("memberships").select("monitoring_consent_at").eq("company_id", C).eq("status", "active").eq("role", "employee"),
    companyFeatures(C),
  ]);
  const all = versions.data ?? [];
  const active = all.find((p) => p.status === "active") ?? null;
  const employees = consents.data ?? [];
  const agreed = employees.filter((m) => m.monitoring_consent_at).length;

  return (
    <>
      <PageHeader title="Tracking settings" description="What the desktop app records while employees are clocked in. Changes apply as soon as you save them." />
      <div className="grid gap-5 xl:grid-cols-[1.25fr_1fr]">
        <Panel title="Settings" subtitle={active?.activated_at ? `Last changed ${fmtDateTime(active.activated_at, company.timezone)}` : "Nothing is recorded until you save."}>
          <PolicyEditor
            companyId={C}
            screenshotsAllowed={features.has("screenshots")}
            initial={{
              idle_warning_seconds: active?.idle_warning_seconds ?? 240,
              auto_break_seconds: active?.auto_break_seconds ?? 300,
              auto_resume: active?.auto_resume ?? true,
              backdate_idle: active?.backdate_idle ?? false,
              pause_on_lock: active?.pause_on_lock ?? true,
              screenshots_enabled: active?.screenshots_enabled ?? false,
              capture_interval_minutes: active?.capture_interval_minutes ?? 5,
              retention_days: active?.retention_days ?? 7,
              track_apps: active?.track_apps ?? true,
              track_websites: active?.track_websites ?? true,
              work_window_only: active?.work_window_only ?? true,
            }}
          />
        </Panel>
        <div className="space-y-5">
          <Panel title="In effect now" subtitle={active ? `Version ${active.version}` : undefined}>
            {active ? <PolicyFacts policy={active} /> : <p className="text-sm text-muted">Tracking is off until you save the settings.</p>}
            <div className="mt-5 flex items-center justify-between border-t border-border pt-4 text-sm">
              <span className="text-muted">Employees who accepted the tracking notice</span>
              <span className="text-fg tabular">
                {agreed} of {employees.length}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-faint">Each employee accepts it once, when they first sign in. Until then their desktop app does not track.</p>
          </Panel>
          <Panel title="History">
            <ol className="space-y-3">
              {all.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-fg">
                    v{p.version}
                    <span className="ml-2 text-xs text-muted">{p.screenshots_enabled ? `screenshots every ${p.capture_interval_minutes} min` : "no screenshots"}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="text-xs text-faint">{fmtDateTime(p.activated_at ?? p.created_at, company.timezone)}</span>
                    <Chip tone={p.status === "active" ? "success" : "neutral"}>{p.status === "active" ? "Active" : "Replaced"}</Chip>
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
