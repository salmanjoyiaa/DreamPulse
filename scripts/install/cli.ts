#!/usr/bin/env tsx
/**
 * DreamPulse installer: `pnpm dreampulse:install [--yes] [--dry-run] [--remote]`.
 *
 *   1. Checks Node, pnpm, Git, the Supabase CLI (and Docker for a local stack).
 *   2. Starts the local Supabase stack, or links a hosted project with --remote.
 *   3. Writes .env (scripts) and apps/web/.env.local (web) without overwriting values you set.
 *   4. Applies migrations, checks the private captures bucket.
 *   5. Creates the first super admin.
 *   6. Optionally loads demo data, then prints how to start the app.
 *
 * Idempotent: every step checks before it changes anything. --dry-run changes nothing.
 * --yes answers every question with its default; values can come from the environment:
 *   INSTALL_ADMIN_EMAIL, INSTALL_ADMIN_NAME, INSTALL_ADMIN_PASSWORD, INSTALL_DEMO_DATA=true|false,
 *   SUPABASE_PROJECT_REF, SUPABASE_DB_PASSWORD (remote only).
 */
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { confirm, input, password as passwordPrompt } from "@inquirer/prompts";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@dreampulse/db";
import { parseServerEnv } from "@dreampulse/config/env";
import { ROOT } from "../lib/env";
import { log } from "../lib/log";

const args = new Set(process.argv.slice(2));
const YES = args.has("--yes") || args.has("-y");
const DRY = args.has("--dry-run");
const REMOTE = args.has("--remote");
// Local installs use the dev-only file so they never mix with a hosted project's .env.local.
const WEB_ENV = path.join(ROOT, REMOTE ? "apps/web/.env.local" : "apps/web/.env.development.local");
const ROOT_ENV = path.join(ROOT, ".env");
const DESKTOP_ENV = path.join(ROOT, "apps/desktop/.env.local");

const isWin = process.platform === "win32";

function run(cmd: string, argv: string[], opts: { capture?: boolean; allowFail?: boolean } = {}): string {
  const r = spawnSync(cmd, argv, { cwd: ROOT, encoding: "utf8", shell: isWin, stdio: opts.capture ? ["ignore", "pipe", "pipe"] : "inherit" });
  if (r.status !== 0 && !opts.allowFail) throw new Error(`${cmd} ${argv.join(" ")} failed${r.stderr ? `:\n${r.stderr.slice(-800)}` : ""}`);
  return (r.stdout ?? "").trim();
}

function version(cmd: string, argv = ["--version"]): string | null {
  try {
    return execFileSync(cmd, argv, { encoding: "utf8", shell: isWin, stdio: ["ignore", "pipe", "ignore"] }).trim().split("\n")[0]!;
  } catch {
    return null;
  }
}

const supabase = (...a: string[]) => ["exec", "supabase", ...a];

async function ask<T>(def: T, question: () => Promise<T>): Promise<T> {
  return YES || DRY ? def : question();
}

// ---------------------------------------------------------------------------------------------
// .env files: parse, merge (existing values win), write
// ---------------------------------------------------------------------------------------------
function readEnv(file: string): Map<string, string> {
  const m = new Map<string, string>();
  if (!existsSync(file)) return m;
  for (const line of readFileSync(file, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const x = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (x) m.set(x[1]!, x[2]!.replace(/^["']|["']$/g, ""));
  }
  return m;
}

function mergeEnv(file: string, values: Record<string, string | undefined>, header: string): string[] {
  const current = readEnv(file);
  // Never add settings for one Supabase project to a file that points at another.
  const target = values.NEXT_PUBLIC_SUPABASE_URL ?? values.VITE_SUPABASE_URL;
  const have = current.get("NEXT_PUBLIC_SUPABASE_URL") ?? current.get("VITE_SUPABASE_URL");
  if (target && have && new URL(have).host !== new URL(target).host) {
    log.warn(`${path.relative(ROOT, file)} points at ${new URL(have).host}, not ${new URL(target).host}. Left unchanged.`);
    return [];
  }
  const added: string[] = [];
  const lines = existsSync(file) ? readFileSync(file, "utf8").replace(/\s*$/, "\n") : `${header}\n`;
  let out = lines;
  for (const [k, v] of Object.entries(values)) {
    if (v === undefined || current.get(k)) continue;
    out += `${k}=${v}\n`;
    added.push(k);
  }
  if (added.length && !DRY) writeFileSync(file, out, { mode: 0o600 });
  return added;
}

// ---------------------------------------------------------------------------------------------
async function main() {
  log.step(`DreamPulse installer${DRY ? " (dry run: nothing will change)" : ""}`);

  // 1. Prerequisites -----------------------------------------------------------------------------
  const node = process.versions.node;
  const nodeMajor = Number(node.split(".")[0]);
  const pnpm = version("pnpm");
  const git = version("git");
  const sb = version("pnpm", supabase("--version"));
  const docker = REMOTE ? "not needed" : version("docker", ["info", "--format", "{{.ServerVersion}}"]);
  const checks: [string, string | null, string][] = [
    ["Node.js 22+", nodeMajor >= 22 ? node : null, "Install Node.js 22 or newer from nodejs.org"],
    ["pnpm", pnpm, "Run: corepack enable"],
    ["Git", git, "Install Git from git-scm.com"],
    ["Supabase CLI", sb, "Run: pnpm install (it is a dev dependency)"],
    ["Docker (running)", docker, "Start Docker Desktop, or use --remote with a hosted project"],
  ];
  for (const [name, v, fix] of checks) v ? log.ok(`${name}: ${v}`) : log.fail(`${name} missing. ${fix}`);
  if (checks.some(([, v]) => !v)) process.exit(1);

  // 2. Supabase stack ---------------------------------------------------------------------------
  let url: string, anon: string, service: string;
  if (!REMOTE) {
    log.step("Local Supabase stack");
    const status = () => run("pnpm", supabase("status", "-o", "env"), { capture: true, allowFail: true });
    let st = status();
    if (!/API_URL=/.test(st)) {
      if (DRY) log.dim("Would run: supabase start");
      else {
        run("pnpm", supabase("start"));
        st = status();
      }
    } else log.ok("Already running");
    const val = (k: string) => st.match(new RegExp(`^${k}="?([^"\\n]+)"?`, "m"))?.[1] ?? "";
    url = val("API_URL") || "http://127.0.0.1:56321";
    anon = val("ANON_KEY");
    service = val("SERVICE_ROLE_KEY");
  } else {
    log.step("Hosted Supabase project");
    const existing = readEnv(ROOT_ENV);
    const ref = process.env.SUPABASE_PROJECT_REF ?? (await ask("", () => input({ message: "Project ref (from the project URL)", required: true })));
    if (!ref) throw new Error("Set SUPABASE_PROJECT_REF for a non-interactive remote install.");
    if (DRY) log.dim(`Would run: supabase link --project-ref ${ref}`);
    else run("pnpm", supabase("link", "--project-ref", ref, ...(process.env.SUPABASE_DB_PASSWORD ? ["--password", process.env.SUPABASE_DB_PASSWORD] : [])));
    url = `https://${ref}.supabase.co`;
    // .env may hold a local stack. Its keys must never be used for (or mistaken for) the hosted project.
    if (existing.get("NEXT_PUBLIC_SUPABASE_URL") && existing.get("NEXT_PUBLIC_SUPABASE_URL") !== url) existing.clear();
    anon = existing.get("NEXT_PUBLIC_SUPABASE_ANON_KEY") || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || (await ask("", () => input({ message: "Anon (publishable) key" })));
    service = existing.get("SUPABASE_SERVICE_ROLE_KEY") || process.env.SUPABASE_SERVICE_ROLE_KEY || (await ask("", () => passwordPrompt({ message: "Service role key (stays on this machine)", mask: "•" })));
  }

  // 3. Environment files ------------------------------------------------------------------------
  log.step("Environment files");
  const existingSeed = readEnv(ROOT_ENV).get("SEED_PASSWORD") || readEnv(WEB_ENV).get("SEED_PASSWORD");
  const shared = {
    APP_ENV: REMOTE ? "production" : "development",
    NEXT_PUBLIC_SUPABASE_URL: url,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: anon,
    SUPABASE_SERVICE_ROLE_KEY: service,
    NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
    CRON_SECRET: randomBytes(24).toString("hex"),
    SEED_PASSWORD: existingSeed || (REMOTE ? randomBytes(12).toString("base64url") : "DreamPulse-demo-2026"),
  };
  for (const [file, header, values] of [
    [ROOT_ENV, "# DreamPulse scripts (seed, installer). Never commit this file.", shared],
    [WEB_ENV, "# DreamPulse web app. Never commit this file.", shared],
    [DESKTOP_ENV, "# DreamPulse desktop app (public values only).", { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: anon, VITE_WEB_URL: "http://localhost:3000" }],
  ] as const) {
    const added = mergeEnv(file, values, header);
    const rel = path.relative(ROOT, file);
    added.length ? log.ok(`${DRY ? "Would add" : "Added"} ${added.join(", ")} to ${rel}`) : log.ok(`${rel} is complete`);
  }
  if (DRY && (!anon || !service)) {
    log.dim("Dry run: the stack is not running, so later steps are described only.");
    log.dim("Would apply migrations, check the captures bucket, create the super admin and ask about demo data.");
    return;
  }
  Object.assign(process.env, Object.fromEntries([...readEnv(ROOT_ENV)].filter(([k]) => !process.env[k])), { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: anon, SUPABASE_SERVICE_ROLE_KEY: service });
  const env = parseServerEnv(process.env);

  // 4. Migrations and storage -------------------------------------------------------------------
  log.step("Database");
  if (DRY) log.dim(`Would run: supabase ${REMOTE ? "db push" : "migration up --local"}`);
  else run("pnpm", REMOTE ? supabase("db", "push", "--include-all") : supabase("migration", "up", "--local"));
  const db = createClient<Database, "dreampulse">(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { db: { schema: "dreampulse" }, auth: { persistSession: false } });
  const { data: buckets, error: bErr } = await db.storage.listBuckets();
  if (bErr) throw new Error(`Storage is not reachable: ${bErr.message}`);
  const captures = buckets.find((b) => b.id === "captures");
  if (captures && !captures.public) log.ok("Private captures bucket is ready");
  else if (captures?.public) throw new Error("The captures bucket is public. Make it private before continuing.");
  else if (DRY) log.dim("Would create the private captures bucket");
  else {
    const { error } = await db.storage.createBucket("captures", { public: false, fileSizeLimit: "5MB", allowedMimeTypes: ["image/jpeg", "image/webp", "image/png"] });
    if (error) throw new Error(`Could not create the captures bucket: ${error.message}`);
    log.ok("Created the private captures bucket");
  }

  // 5. First super admin ------------------------------------------------------------------------
  log.step("Super admin");
  const { count: supers } = await db.from("platform_admins").select("user_id", { count: "exact", head: true }).is("seed_batch_id", null);
  if (supers) log.ok(`${supers} super admin${supers === 1 ? "" : "s"} already set up`);
  else {
    const email = process.env.INSTALL_ADMIN_EMAIL ?? (await ask("", () => input({ message: "Super admin email", required: true })));
    if (!email) {
      log.warn("Skipped: set INSTALL_ADMIN_EMAIL (and INSTALL_ADMIN_PASSWORD) to create one non-interactively.");
    } else {
      const name = process.env.INSTALL_ADMIN_NAME ?? (await ask("Platform admin", () => input({ message: "Full name", default: "Platform admin" })));
      const generated = randomBytes(12).toString("base64url");
      const pw = process.env.INSTALL_ADMIN_PASSWORD ?? (await ask(generated, () => passwordPrompt({ message: "Password (at least 12 characters)", mask: "•", validate: (v) => v.length >= 12 || "Use at least 12 characters" })));
      if (DRY) log.dim(`Would create ${email} as super admin`);
      else {
        let userId: string | undefined;
        const created = await db.auth.admin.createUser({ email, password: pw, email_confirm: true, user_metadata: { full_name: name } });
        if (created.error) {
          // Existing account: promote it (idempotent re-runs).
          for (let page = 1; !userId && page < 50; page++) {
            const { data } = await db.auth.admin.listUsers({ page, perPage: 200 });
            userId = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase())?.id;
            if (data.users.length < 200) break;
          }
          if (!userId) throw new Error(`Could not create ${email}: ${created.error.message}`);
        } else userId = created.data.user.id;
        const { error } = await db.from("profiles").upsert({ id: userId, full_name: name, email, must_change_password: !process.env.INSTALL_ADMIN_PASSWORD && YES }, { onConflict: "id" });
        if (error) throw new Error(`Could not save the profile: ${error.message}`);
        const pa = await db.from("platform_admins").upsert({ user_id: userId }, { onConflict: "user_id", ignoreDuplicates: true });
        if (pa.error) throw new Error(`Could not grant super admin: ${pa.error.message}`);
        await db.rpc("refresh_role_claims", { p_users: [userId] });
        log.ok(`${email} is a super admin`);
        if (!process.env.INSTALL_ADMIN_PASSWORD && YES) log.warn(`Temporary password: ${pw}  (change it on first sign-in)`);
      }
    }
  }

  // 6. Demo data --------------------------------------------------------------------------------
  log.step("Demo data");
  const { data: batches } = await db.from("seed_batches").select("id,status").in("status", ["loaded", "loading"]);
  if (batches?.length) log.ok("Demo data is already loaded");
  else {
    const wanted = process.env.INSTALL_DEMO_DATA ? process.env.INSTALL_DEMO_DATA === "true" : await ask(!REMOTE, () => confirm({ message: "Load demo data (Dream Stays, 11 more companies, 4 weeks of activity)?", default: !REMOTE }));
    if (!wanted) log.dim("Skipped. Load it later with: pnpm seed");
    else if (DRY) log.dim("Would load demo data");
    else if (env.APP_ENV === "production" && !env.ALLOW_SEED) log.warn("Not loading demo data into production. Set ALLOW_SEED=true to override.");
    else {
      const { loadSeed } = await import("../seed/load");
      const r = await loadSeed(db, { password: env.SEED_PASSWORD ?? "DreamPulse-demo-2026", captures: "light", label: "installer" });
      log.ok(`Loaded demo data (batch ${r.batchId})`);
      for (const l of r.logins) log.dim(`  ${l.role.padEnd(22)} ${l.email}`);
      log.dim(`  Password               ${env.SEED_PASSWORD ?? "DreamPulse-demo-2026"}`);
    }
  }

  log.step("Done");
  console.log(`\n  Start the app:   pnpm dev\n  Open:            http://localhost:3000\n${REMOTE ? "" : "  Supabase Studio: http://127.0.0.1:56323\n  Email inbox:     http://127.0.0.1:56324\n"}`);
}

main().catch((e: unknown) => {
  log.fail(e instanceof Error ? e.message : String(e));
  process.exit(1);
});
