#!/usr/bin/env tsx
import { confirm } from "@inquirer/prompts";
import { seedingAllowed } from "@dreampulse/config/env";
import { loadEnv } from "../lib/env";
import { log } from "../lib/log";
import { serviceClient } from "../lib/supabase";
import { deleteSeed, seedStatus } from "./delete";
import { loadSeed } from "./load";

const args = process.argv.slice(2);
const cmd = args[0] ?? "status";
const flag = (name: string) => args.includes(`--${name}`);
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

async function main() {
  const env = loadEnv();
  const db = serviceClient(env);

  if (cmd === "status") {
    const s = await seedStatus(db);
    if (!s.length) return log.ok("No seed batches.");
    for (const b of s) {
      console.log(`${b.id}  ${b.status.padEnd(8)}  ${b.created_at}  ${b.label}`);
      if (b.counts) log.dim(`  ${Object.entries(b.counts as Record<string, number>).filter(([k]) => !k.startsWith("_")).map(([k, v]) => `${k}=${v}`).join("  ")}`);
    }
    return;
  }

  if (!seedingAllowed(env)) {
    log.fail(`Refusing to ${cmd} seed data: APP_ENV=${env.APP_ENV}. Set ALLOW_SEED=true to override.`);
    process.exit(2);
  }

  if (cmd === "load") {
    const existing = (await seedStatus(db)).filter((b) => b.status === "loaded" || b.status === "loading");
    if (existing.length) {
      log.warn(`A seed batch is already loaded (${existing[0]!.id}). Run "pnpm seed:delete" first.`);
      process.exit(1);
    }
    const password = env.SEED_PASSWORD ?? "DreamPulse-demo-2026";
    const t0 = Date.now();
    const res = await loadSeed(db, {
      password,
      captures: (opt("captures") as "none" | "light" | "full" | undefined) ?? "light",
      timezone: opt("timezone"),
      label: opt("label"),
    });
    log.ok(`Seed loaded in ${((Date.now() - t0) / 1000).toFixed(1)} s · batch ${res.batchId} · tz ${res.timezone}`);
    for (const l of res.logins) console.log(`  ${l.role.padEnd(24)} ${l.email}`);
    console.log(`  Password                 ${env.SEED_PASSWORD ? "(SEED_PASSWORD)" : password}`);
    return;
  }

  if (cmd === "delete") {
    const batches = (await seedStatus(db)).filter((b) => b.status !== "deleted");
    if (!batches.length) return log.ok("Nothing to delete.");
    if (!flag("yes")) {
      const ok = await confirm({ message: `Delete ${batches.length} seed batch(es) and every row, user and file they created?`, default: false });
      if (!ok) return log.warn("Cancelled.");
    }
    for (const b of batches) {
      const r = await deleteSeed(db, b.id);
      log.ok(`Deleted batch ${b.id}: ${r.users} users, ${r.objects} files, ${r.rows} rows`);
    }
    return;
  }

  log.fail(`Unknown command "${cmd}". Use load | delete | status.`);
  process.exit(1);
}

main().catch((e: unknown) => {
  log.fail(e instanceof Error ? e.message : String(e));
  process.exit(1);
});
