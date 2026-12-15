#!/usr/bin/env tsx
/**
 * Creates (or promotes) a platform super admin: `pnpm super-admin [--local]`.
 *
 * Uses the hosted project in apps/web/.env.local, or the local stack with --local. Shows the target
 * before changing anything. The password is typed here, hidden, and never printed or stored.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { confirm, input, password } from "@inquirer/prompts";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@dreampulse/db";
import { ROOT } from "../lib/env";
import { log } from "../lib/log";

async function main() {
  const file = path.join(ROOT, process.argv.includes("--local") ? "apps/web/.env.development.local" : "apps/web/.env.local");
  if (!existsSync(file)) throw new Error(`${path.relative(ROOT, file)} is missing.`);
  const env = new Map<string, string>();
  for (const line of readFileSync(file, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) env.set(m[1]!, m[2]!.replace(/^["']|["']$/g, ""));
  }
  const url = env.get("NEXT_PUBLIC_SUPABASE_URL");
  const key = env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error(`${path.relative(ROOT, file)} needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.`);
  const db = createClient<Database, "dreampulse">(url, key, { db: { schema: "dreampulse" }, auth: { persistSession: false } });

  log.step(`Super admin on ${new URL(url).host}`);
  const { count, error: countError } = await db.from("platform_admins").select("user_id", { count: "exact", head: true });
  if (countError) throw new Error(`Could not read this project: ${countError.message}`);
  log.ok(`Connected. ${count ?? 0} super admin${count === 1 ? "" : "s"} now`);
  const email = (await input({ message: "Email", required: true, validate: (v) => /^\S+@\S+\.\S+$/.test(v.trim()) || "Enter an email address" })).trim().toLowerCase();

  let userId: string | undefined;
  for (let page = 1; !userId && page < 200; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(error.message);
    userId = data.users.find((u) => u.email?.toLowerCase() === email)?.id;
    if (data.users.length < 200) break;
  }
  if (userId) {
    if (!(await confirm({ message: `${email} already has an account. Make it a super admin? Its password stays the same.`, default: false }))) return;
  } else {
    const name = await input({ message: "Full name", required: true });
    const pw = await password({ message: "Password (at least 12 characters)", mask: "•", validate: (v) => v.length >= 12 || "Use at least 12 characters" });
    const again = await password({ message: "Password again", mask: "•" });
    if (pw !== again) throw new Error("The passwords do not match. Nothing was created.");
    const { data, error } = await db.auth.admin.createUser({ email, password: pw, email_confirm: true, user_metadata: { full_name: name } });
    if (error) throw new Error(`Could not create ${email}: ${error.message}`);
    userId = data.user.id;
    const p = await db.from("profiles").upsert({ id: userId, full_name: name, email }, { onConflict: "id" });
    if (p.error) throw new Error(`Could not save the profile: ${p.error.message}`);
  }
  const pa = await db.from("platform_admins").upsert({ user_id: userId }, { onConflict: "user_id", ignoreDuplicates: true });
  if (pa.error) throw new Error(`Could not grant super admin: ${pa.error.message}`);
  await db.rpc("refresh_role_claims", { p_users: [userId] });
  log.ok(`${email} is a super admin. In production the first sign-in asks for an authenticator app.`);
}

main().catch((e: unknown) => {
  log.fail(e instanceof Error ? e.message : String(e));
  process.exit(1);
});
