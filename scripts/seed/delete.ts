import { CAPTURES_BUCKET, type DreamPulseClient } from "@dreampulse/db";
import { inChunks, must } from "../lib/supabase";

export async function seedStatus(db: DreamPulseClient) {
  return must(await db.from("seed_batches").select("*").order("created_at", { ascending: false }), "seed status");
}

/**
 * Removes a batch: storage objects first, then every row (purge_seed_batch, which also deletes the
 * seed auth users). The batch row stays with status "deleted" and the audit entry remains.
 */
export async function deleteSeed(db: DreamPulseClient, batchId: string, actor: string | null = null) {
  const batch = must(await db.from("seed_batches").select("*").eq("id", batchId).single(), "batch");
  must(await db.from("seed_batches").update({ status: "deleting" }).eq("id", batchId), "mark deleting");

  // Files: recorded paths plus any capture rows of the batch (covers interrupted loads).
  const paths = new Set<string>((batch.storage_paths as string[] | null) ?? []);
  for (let from = 0; ; from += 1000) {
    const rows = must(await db.from("captures").select("storage_path").eq("seed_batch_id", batchId).not("storage_path", "is", null).range(from, from + 999), "capture paths");
    rows.forEach((r) => r.storage_path && paths.add(r.storage_path));
    if (rows.length < 1000) break;
  }
  await inChunks([...paths], 500, async (chunk) => {
    const res = await db.storage.from(CAPTURES_BUCKET).remove(chunk);
    if (res.error) throw new Error(`remove files: ${res.error.message}`);
  });

  // Activity by demo users while demonstrating belongs to the demo; real people's data still blocks the purge.
  must(await db.rpc("adopt_demo_activity", { p_batch: batchId }), "adopt");
  const result = (must(await db.rpc("purge_seed_batch", { p_batch: batchId }), "purge") ?? {}) as Record<string, number>;
  const users = result.auth_users ?? 0;
  const rows = Object.entries(result).reduce((sum, [k, v]) => (k === "auth_users" ? sum : sum + Number(v || 0)), 0);

  // Restore job status rows the seed overwrote.
  const before = ((batch.counts ?? {}) as { _jobs_before?: { id: string }[] })._jobs_before ?? [];
  for (const j of before) {
    const { id, ...rest } = j;
    must(await db.from("jobs").update(rest).eq("id", id), "restore jobs");
  }

  must(
    await db.from("audit_log").insert(
      { company_id: null, actor_user_id: actor, actor_label: actor ? "Platform admin" : "Seed CLI", action: "seed.delete", target_type: "seed_batch", target_id: batchId, metadata: { users, rows, objects: paths.size } },
      { defaultToNull: false },
    ),
    "audit seed.delete",
  );
  return { objects: paths.size, rows, users, detail: result };
}
