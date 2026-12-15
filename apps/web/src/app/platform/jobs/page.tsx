import type { Metadata } from "next";
import { Chip, Panel, STATUS_TONE } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { bytes } from "@/lib/data/platform";
import { fmtDateTime, title } from "@/lib/labels";
import { requirePlatform } from "@/lib/session";
import { adminClient } from "@/lib/supabase/admin";
import { RunJob } from "./jobs-client";

export const metadata: Metadata = { title: "Jobs" };

export default async function JobsPage() {
  await requirePlatform("/platform/jobs");
  const db = adminClient();
  const [jobs, runs] = await Promise.all([db.from("jobs").select("*").order("id"), db.from("retention_runs").select("*").order("started_at", { ascending: false }).limit(15)]);
  const now = Date.now();
  return (
    <>
      <PageHeader title="Jobs and retention" description="Scheduled work. Vercel Cron calls each job with a shared secret; you can also run one now." />
      <ul className="grid gap-5 lg:grid-cols-2 2xl:grid-cols-4">
        {[...(jobs.data ?? []), { id: "health", description: "Probes the API, database, auth, storage, realtime and desktop ingest", schedule: "Every 10 minutes", last_status: null, last_run_at: null, next_run_at: null, last_error: null, attempts: 0 }].map((j) => {
          const overdue = j.next_run_at && Date.parse(j.next_run_at) < now - 2 * 3600_000;
          return (
            <li key={j.id} className="card flex flex-col p-6">
              <div className="flex items-start justify-between gap-3">
                <p className="font-mono text-sm text-fg">{j.id}</p>
                {j.last_status ? <Chip tone={overdue ? "warning" : (STATUS_TONE[j.last_status] ?? (j.last_status === "ok" ? "success" : j.last_status === "retrying" ? "warning" : "danger"))}>{overdue ? "Overdue" : title(j.last_status)}</Chip> : null}
              </div>
              <p className="mt-2 text-sm text-muted">{j.description}</p>
              <dl className="mt-4 grid grid-cols-2 gap-y-1.5 text-xs">
                <dt className="text-faint">Schedule</dt>
                <dd className="text-right text-fg">{j.schedule}</dd>
                <dt className="text-faint">Last run</dt>
                <dd className="text-right text-fg">{j.last_run_at ? fmtDateTime(j.last_run_at, "UTC") : "—"}</dd>
                <dt className="text-faint">Next run</dt>
                <dd className="text-right text-fg">{j.next_run_at ? fmtDateTime(j.next_run_at, "UTC") : "—"}</dd>
              </dl>
              {j.last_error ? <p className="mt-3 rounded-lg bg-accent/10 px-3 py-2 text-xs text-accent">{j.last_error}</p> : null}
              <div className="mt-auto pt-5">
                <RunJob id={j.id as "capture_retention" | "attendance_rollup" | "stale_devices" | "health"} />
              </div>
            </li>
          );
        })}
      </ul>
      <Panel title="Retention runs" subtitle="Expired captures removed from storage" className="mt-5" bodyClassName="-mx-5 -mb-5 overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted">
              <th scope="col" className="px-5 py-3 font-normal">Started</th>
              <th scope="col" className="px-3 py-3 font-normal">Trigger</th>
              <th scope="col" className="px-3 py-3 text-right font-normal">Captures</th>
              <th scope="col" className="px-3 py-3 text-right font-normal">Files</th>
              <th scope="col" className="px-3 py-3 text-right font-normal">Freed</th>
              <th scope="col" className="px-5 py-3 font-normal">Status</th>
            </tr>
          </thead>
          <tbody>
            {(runs.data ?? []).map((r) => (
              <tr key={r.id} className="border-b border-border/70 last:border-0">
                <td className="px-5 py-2.5 text-muted tabular">{fmtDateTime(r.started_at, "UTC")}</td>
                <td className="px-3 py-2.5 text-muted">{r.triggered_by.startsWith("manual") ? "Manual" : title(r.triggered_by)}</td>
                <td className="px-3 py-2.5 text-right text-fg tabular">{r.captures_deleted.toLocaleString()}</td>
                <td className="px-3 py-2.5 text-right text-muted tabular">{r.objects_deleted.toLocaleString()}</td>
                <td className="px-3 py-2.5 text-right text-muted tabular">{bytes(Number(r.bytes_freed))}</td>
                <td className="px-5 py-2.5">
                  <Chip tone={r.status === "ok" ? "success" : r.status === "running" ? "warning" : "danger"}>{title(r.status)}</Chip>
                  {r.error ? <span className="ml-2 text-xs text-danger">{r.error}</span> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </>
  );
}
