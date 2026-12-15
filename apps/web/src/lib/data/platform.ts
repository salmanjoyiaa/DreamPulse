import "server-only";
import { cache } from "react";
import { adminClient } from "../supabase/admin";

/** Badge counts for the platform sidebar. Service role: these span every tenant. */
export const platformCounts = cache(async () => {
  const db = adminClient();
  const head = { count: "exact" as const, head: true };
  const [prov, privacy, policies, failing, quotes] = await Promise.all([
    db.from("provisioning_requests").select("id", head).eq("status", "pending"),
    db.from("privacy_requests").select("id", head).eq("status", "pending"),
    db.from("capture_policies").select("id", head).eq("status", "pending_approval"),
    db.from("jobs").select("id", head).eq("last_status", "failed"),
    db.from("quote_requests").select("id", head).eq("status", "new"),
  ]);
  return { quotes: quotes.count ?? 0, provisioning: prov.count ?? 0, privacy: privacy.count ?? 0, policies: policies.count ?? 0, failingJobs: failing.count ?? 0 };
});

/** Latest check per component, plus the series for its sparkline. */
export async function healthSummary() {
  const { data } = await adminClient().from("health_checks").select("component, status, latency_ms, detail, at").order("at", { ascending: false }).limit(600);
  const by = new Map<string, { status: string; latency: number | null; detail: string | null; at: string; series: number[]; incidents: number }>();
  for (const r of data ?? []) {
    const cur = by.get(r.component);
    if (!cur) by.set(r.component, { status: r.status, latency: r.latency_ms, detail: r.detail, at: r.at, series: [r.latency_ms ?? 0], incidents: r.status === "healthy" ? 0 : 1 });
    else {
      if (cur.series.length < 24) cur.series.unshift(r.latency_ms ?? 0);
      if (r.status !== "healthy") cur.incidents++;
    }
  }
  return [...by.entries()].map(([component, v]) => ({ component, ...v }));
}

export const COMPONENT_LABEL: Record<string, string> = {
  api: "API",
  database: "Database",
  realtime: "Realtime",
  storage: "Storage",
  jobs: "Scheduled jobs",
  desktop_ingest: "Desktop ingest",
  auth: "Authentication",
  email: "Email",
};

export const money = (cents: number) => `$${Math.round(cents / 100).toLocaleString("en-US")}`;
export const bytes = (n: number) => (n >= 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(1)} GB` : n >= 1024 ** 2 ? `${(n / 1024 ** 2).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);
