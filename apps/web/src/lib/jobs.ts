import "server-only";
import { CAPTURES_BUCKET } from "@dreampulse/db";
import * as publicEnv from "./public-env";
import { adminClient } from "./supabase/admin";

export type JobId = "capture_retention" | "attendance_rollup" | "stale_devices" | "health";

/** Deletes expired captures: storage objects first, then marks rows deleted. Batches until done or out of time. */
export async function runRetention(triggeredBy: string, budgetMs = 50_000) {
  const db = adminClient();
  const started = Date.now();
  const run = await db.from("retention_runs").insert({ triggered_by: triggeredBy, status: "running" }).select("id").single();
  if (run.error || !run.data) throw new Error(`retention run: ${run.error?.message}`);
  let total = 0;
  for (;;) {
    const { data: batch, error } = await db.rpc("retention_candidates", { p_limit: 500 });
    if (error) {
      await db.rpc("retention_finish", { p_run: run.data.id, p_ids: [], p_objects: 0, p_bytes: 0, p_error: error.message });
      throw error;
    }
    if (!batch?.length) {
      if (total === 0) await db.rpc("retention_finish", { p_run: run.data.id, p_ids: [], p_objects: 0, p_bytes: 0 });
      break;
    }
    const paths = batch.map((b) => b.storage_path).filter((p): p is string => !!p);
    let removeError: string | undefined;
    if (paths.length) {
      const res = await db.storage.from(CAPTURES_BUCKET).remove(paths);
      if (res.error) removeError = res.error.message;
    }
    const bytes = batch.reduce((s, b) => s + Number(b.bytes ?? 0), 0);
    // Rows are marked deleted only when their files are gone; a storage error leaves them for the next run.
    await db.rpc("retention_finish", {
      p_run: run.data.id,
      p_ids: removeError ? [] : batch.map((b) => b.id),
      p_objects: removeError ? 0 : paths.length,
      p_bytes: removeError ? 0 : bytes,
      p_error: removeError,
    });
    if (removeError) throw new Error(`storage remove: ${removeError}`);
    total += batch.length;
    if (batch.length < 500 || Date.now() - started > budgetMs) break;
  }
  return { runId: run.data.id, deleted: total };
}

export async function runRollup() {
  const { data, error } = await adminClient().rpc("run_attendance_rollup");
  if (error) {
    await adminClient().from("jobs").update({ last_run_at: new Date().toISOString(), last_status: "failed", last_error: error.message }).eq("id", "attendance_rollup");
    throw error;
  }
  return { people: data };
}

export async function runStaleDevices() {
  const { data, error } = await adminClient().rpc("run_stale_devices", { p_minutes: 5 });
  if (error) throw error;
  return { stale: data };
}

async function timed<T>(fn: () => PromiseLike<T>): Promise<{ ms: number; ok: boolean; detail: string | null }> {
  const t = performance.now();
  try {
    const out = (await fn()) as { error?: { message?: string } | null };
    const ms = Math.round(performance.now() - t);
    return out && typeof out === "object" && "error" in out && out.error ? { ms, ok: false, detail: out.error.message ?? "error" } : { ms, ok: true, detail: null };
  } catch (e) {
    return { ms: Math.round(performance.now() - t), ok: false, detail: e instanceof Error ? e.message : "error" };
  }
}

/** Probes each component and records one health_checks row per component. Also prunes old operational rows. */
export async function runHealth() {
  const db = adminClient();
  const url = publicEnv.SUPABASE_URL;
  const [database, storage, auth, realtime, jobs, ingest] = await Promise.all([
    timed(() => db.from("plans").select("id", { head: true, count: "exact" })),
    timed(() => db.storage.from(CAPTURES_BUCKET).list("", { limit: 1 })),
    timed(() => db.auth.admin.listUsers({ page: 1, perPage: 1 })),
    timed(async () => {
      const r = await fetch(`${url}/realtime/v1/api/ping`, { headers: { apikey: publicEnv.SUPABASE_ANON_KEY }, signal: AbortSignal.timeout(5000) });
      return r.status < 500 ? {} : { error: { message: `HTTP ${r.status}` } };
    }),
    timed(async () => {
      const { data } = await db.from("jobs").select("id, last_status, next_run_at");
      const bad = (data ?? []).filter((j) => j.last_status === "failed" || (j.next_run_at && Date.parse(j.next_run_at) < Date.now() - 2 * 3600_000));
      return bad.length ? { error: { message: `${bad.map((b) => b.id).join(", ")} behind or failing` } } : {};
    }),
    timed(() => db.from("device_heartbeats").select("id", { head: true, count: "exact" }).gte("at", new Date(Date.now() - 10 * 60_000).toISOString())),
  ]);
  const api = { ms: database.ms, ok: true, detail: null };
  const rows = Object.entries({ api, database, storage, auth, realtime, jobs, desktop_ingest: ingest }).map(([component, r]) => ({
    component,
    status: r.ok ? (r.ms > 2000 ? "degraded" : "healthy") : component === "jobs" || component === "realtime" ? "degraded" : "down",
    latency_ms: r.ms,
    detail: r.detail,
  }));
  const { error } = await db.from("health_checks").insert(rows);
  if (error) throw error;
  await db.rpc("prune_operational");
  return { checks: rows.map((r) => `${r.component}:${r.status}`) };
}

export async function runJob(id: JobId, triggeredBy: string) {
  switch (id) {
    case "capture_retention":
      return runRetention(triggeredBy);
    case "attendance_rollup":
      return runRollup();
    case "stale_devices":
      return runStaleDevices();
    case "health":
      return runHealth();
  }
}
