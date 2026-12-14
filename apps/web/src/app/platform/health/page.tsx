import type { Metadata } from "next";
import { Chip, Panel, Sparkline } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { COMPONENT_LABEL, healthSummary } from "@/lib/data/platform";
import { fmtDateTime, title } from "@/lib/labels";
import { requirePlatform } from "@/lib/session";
import { adminClient } from "@/lib/supabase/admin";
import { RunJob } from "../jobs/jobs-client";

export const metadata: Metadata = { title: "Infrastructure" };

export default async function HealthPage() {
  await requirePlatform("/platform/health");
  const [summary, incidents] = await Promise.all([
    healthSummary(),
    adminClient().from("health_checks").select("id, component, status, detail, latency_ms, at").neq("status", "healthy").order("at", { ascending: false }).limit(20),
  ]);
  return (
    <>
      <PageHeader title="Infrastructure" description="Health probes every 10 minutes. Latency in milliseconds over the last checks." actions={<RunJob id="health" />} />
      <ul className="grid gap-5 md:grid-cols-2 2xl:grid-cols-4">
        {summary.map((h) => (
          <li key={h.component} className="card p-6">
            <div className="flex items-start justify-between gap-3">
              <p className="font-medium text-fg">{COMPONENT_LABEL[h.component] ?? h.component}</p>
              <Chip tone={h.status === "healthy" ? "success" : h.status === "degraded" ? "warning" : "danger"}>{title(h.status)}</Chip>
            </div>
            <p className="display mt-3 text-3xl text-fg tabular">
              {h.latency ?? "—"}
              <span className="text-base text-muted"> ms</span>
            </p>
            <Sparkline values={h.series} width={220} height={40} className="mt-3 w-full" />
            <p className="mt-3 text-xs text-muted">
              Checked {fmtDateTime(h.at, "UTC")} · {h.incidents} issue{h.incidents === 1 ? "" : "s"} in the window
            </p>
            {h.detail ? <p className="mt-2 text-xs text-accent">{h.detail}</p> : null}
          </li>
        ))}
      </ul>
      <Panel title="Recent issues" className="mt-5">
        {(incidents.data ?? []).length === 0 ? (
          <p className="text-sm text-muted">No degraded or failed checks in the last 30 days.</p>
        ) : (
          <ul className="divide-y divide-border">
            {(incidents.data ?? []).map((i) => (
              <li key={i.id} className="flex flex-col gap-1 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between">
                <span className="flex items-center gap-2">
                  <Chip tone={i.status === "degraded" ? "warning" : "danger"}>{title(i.status)}</Chip>
                  <span className="text-fg">{COMPONENT_LABEL[i.component] ?? i.component}</span>
                  {i.detail ? <span className="text-muted">· {i.detail}</span> : null}
                </span>
                <span className="text-xs text-faint">{fmtDateTime(i.at, "UTC")}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
