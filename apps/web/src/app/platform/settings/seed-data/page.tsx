import type { Metadata } from "next";
import { AlertTriangle, Database } from "lucide-react";
import { seedingAllowed } from "@dreampulse/config/env";
import { Chip, EmptyState, Panel, STATUS_TONE } from "@dreampulse/ui";
import { PageHeader } from "@/components/page-header";
import { env } from "@/lib/env";
import { fmtDateTime, title } from "@/lib/labels";
import { requirePlatform } from "@/lib/session";
import { adminClient } from "@/lib/supabase/admin";
import { SeedActions } from "./seed-client";

export const metadata: Metadata = { title: "Demo data" };
export const maxDuration = 300;

const COUNT_LABEL: Record<string, string> = {
  companies: "Companies", auth_users: "Accounts", memberships: "Memberships", time_entries: "Time entries", breaks: "Breaks", captures: "Captures",
  attendance_days: "Attendance days", leave_requests: "Leave requests", devices: "Devices", audit_log: "Audit rows", app_usage: "App usage rows",
};

export default async function SeedDataPage() {
  const { session } = await requirePlatform("/platform/settings/seed-data");
  const e = env();
  const allowed = seedingAllowed(e);
  const { data: batches } = await adminClient().from("seed_batches").select("*").order("created_at", { ascending: false }).limit(20);
  const loaded = (batches ?? []).find((b) => b.status === "loaded" || b.status === "loading" || b.status === "failed" || b.status === "deleting");
  const counts = (loaded?.counts ?? {}) as Record<string, number>;

  return (
    <>
      <PageHeader title="Demo data" description="A realistic, clearly fake dataset: Dream Stays with 47 people plus 11 other companies. Every demo row is tagged with its batch, so deleting it never touches real data." />
      {!allowed ? (
        <p className="mb-5 flex items-center gap-2 rounded-[12px] border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-fg">
          <AlertTriangle className="size-4 text-danger" aria-hidden="true" />
          This is a production environment. Loading demo data is blocked unless ALLOW_SEED=true is set on the server.
        </p>
      ) : null}
      <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <Panel
          title={loaded ? "Loaded batch" : "No demo data"}
          subtitle={loaded ? `${loaded.label} · ${fmtDateTime(loaded.created_at, "UTC")}` : "The database holds only real data."}
          action={loaded ? <Chip tone={STATUS_TONE[loaded.status] ?? "neutral"}>{title(loaded.status)}</Chip> : null}
        >
          {loaded ? (
            <dl className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm sm:grid-cols-3">
              {Object.entries(COUNT_LABEL).map(([k, label]) =>
                counts[k] !== undefined ? (
                  <div key={k} className="flex justify-between border-b border-border/60 py-1.5">
                    <dt className="text-muted">{label}</dt>
                    <dd className="text-fg tabular">{Number(counts[k]).toLocaleString()}</dd>
                  </div>
                ) : null,
              )}
            </dl>
          ) : (
            <EmptyState icon={<Database />} title="Nothing loaded" description="Load the demo to explore every screen with believable data." />
          )}
          <div className="mt-6 border-t border-border pt-5">
            <SeedActions batchId={loaded?.id ?? null} allowed={allowed} hasPassword={!!e.SEED_PASSWORD} actor={session.full_name} />
          </div>
        </Panel>
        <Panel title="What you get">
          <ul className="space-y-2.5 text-sm text-muted">
            <li>• Dream Stays (Pro, 60 seats) with 47 people across 6 departments, shifts, teams and 6 projects.</li>
            <li>• Four weeks of attendance, breaks, corrections, leave and a shift swap, with today in progress.</li>
            <li>• Capture policy history (v1–v3), acknowledgements, devices and blurred placeholder captures. No real screenshots.</li>
            <li>• 11 other companies so the platform console has revenue, storage and health to show.</li>
            <li>• Sign-in for every demo account uses SEED_PASSWORD. Emails end in @dreamstays.example and other reserved domains.</li>
            <li>• Demo data is a snapshot. Live heartbeats age from the moment it loads; reload it before a demo.</li>
          </ul>
        </Panel>
      </div>
      <Panel title="History" className="mt-5" bodyClassName="-mx-5 -mb-5 overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted">
              <th scope="col" className="px-5 py-3 font-normal">Batch</th>
              <th scope="col" className="px-3 py-3 font-normal">Loaded</th>
              <th scope="col" className="px-3 py-3 font-normal">Deleted</th>
              <th scope="col" className="px-5 py-3 font-normal">Status</th>
            </tr>
          </thead>
          <tbody>
            {(batches ?? []).map((b) => (
              <tr key={b.id} className="border-b border-border/70 last:border-0">
                <td className="px-5 py-2.5">
                  <span className="block text-fg">{b.label}</span>
                  <span className="block font-mono text-[11px] text-faint">{b.id}</span>
                </td>
                <td className="px-3 py-2.5 text-muted">{fmtDateTime(b.created_at, "UTC")}</td>
                <td className="px-3 py-2.5 text-muted">{b.deleted_at ? fmtDateTime(b.deleted_at, "UTC") : "—"}</td>
                <td className="px-5 py-2.5">
                  <Chip tone={STATUS_TONE[b.status] ?? "neutral"}>{title(b.status)}</Chip>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </>
  );
}
