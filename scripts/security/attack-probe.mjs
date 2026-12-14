#!/usr/bin/env node
/**
 * Attack probe: signs in as the demo employee and tries to read, change or delete what an employee
 * must never touch (colleagues' data, other companies, audit log, admin functions, capture files).
 * Run against a LOCAL stack only, with demo data loaded:  pnpm security:probe
 * Exit code 1 if anything that should be refused was allowed.
 */
import { createClient } from "@supabase/supabase-js";
if (!/127\.0\.0\.1|localhost/.test(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "")) { console.error("Refusing: run the probe against a local Supabase only."); process.exit(2); }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const svc = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { db: { schema: "dreampulse" }, auth: { persistSession: false } });
const sb = createClient(url, anon, { db: { schema: "dreampulse" }, auth: { persistSession: false } });
const { data: s, error: le } = await sb.auth.signInWithPassword({ email: "daniel.reyes@dreamstays.example", password: process.env.SEED_PASSWORD });
if (le) throw le;
const me = s.user.id;
const { data: m } = await svc.from("memberships").select("company_id").eq("user_id", me).single();
const C = m.company_id;
const { data: other } = await svc.from("memberships").select("user_id").eq("company_id", C).neq("user_id", me).limit(1).single();
const { data: otherCo } = await svc.from("companies").select("id").neq("id", C).limit(1).single();
const { data: cap } = await svc.from("captures").select("storage_path").eq("user_id", other.user_id).not("storage_path", "is", null).limit(1).maybeSingle();
const res = [];
const check = (name, leaked) => res.push(`${leaked ? "LEAK " : "safe "} ${name}`);
for (const t of ["time_entries", "attendance_days", "app_usage", "site_usage", "captures", "leave_requests", "time_corrections", "devices", "activity_samples", "leave_balances", "privacy_requests"]) {
  const { data } = await sb.from(t).select("user_id").eq("user_id", other.user_id).limit(1);
  check(`read colleague ${t}`, (data ?? []).length > 0);
}
{ const { data } = await sb.from("audit_log").select("subject_user_id, actor_user_id").limit(1000); check("read audit entries about other people", (data ?? []).some((r) => r.subject_user_id !== me && r.actor_user_id !== me)); }
for (const t of ["platform_settings", "platform_admins", "rate_limits", "demo_requests", "provisioning_requests", "seed_batches", "jobs", "health_checks"]) {
  const { data } = await sb.from(t).select("*").limit(1);
  check(`read ${t}`, (data ?? []).length > 0);
}
{ const { data } = await sb.from("companies").select("id").eq("id", otherCo.id); check("read another company", (data ?? []).length > 0); }
{ const { data } = await sb.from("memberships").select("user_id").eq("company_id", otherCo.id).limit(1); check("read another company's members", (data ?? []).length > 0); }
{ const { error } = await sb.from("time_entries").insert({ company_id: C, user_id: other.user_id, kind: "work", started_at: new Date().toISOString() }); check("insert time for colleague", !error); }
{ const { data } = await sb.from("time_entries").update({ started_at: new Date(Date.now() - 864e5).toISOString() }).eq("user_id", me).select("id"); check("edit own time directly", (data ?? []).length > 0); }
{ const { data } = await sb.from("memberships").update({ role: "admin" }).eq("user_id", me).select("user_id"); check("promote self to admin", (data ?? []).length > 0); }
{ const { data } = await sb.from("profiles").update({ full_name: "Hacked" }).eq("id", other.user_id).select("id"); check("rename colleague", (data ?? []).length > 0); }
{ const { error } = await sb.from("audit_log").delete().gte("id", 0); const { count } = await svc.from("audit_log").select("id", { count: "exact", head: true }); check("wipe audit log", !error && count === 0); }
for (const [fn, args] of [["purge_seed_batch", { p_batch: "00000000-0000-0000-0000-000000000000" }], ["adopt_demo_activity", { p_batch: "00000000-0000-0000-0000-000000000000" }], ["seed_mfa_factors", { p_users: [me] }], ["run_stale_devices", {}], ["refresh_role_claims", { p_users: [me] }], ["set_platform_admin", { p_user: me, p_grant: true }], ["set_company_features", { p_company: C, p_overrides: { screenshots: true } }], ["delete_member", { p_company: C, p_user: other.user_id, p_reason: "attack attempt" }], ["set_platform_settings", { p_values: { contact_email: "x@evil.example" } }], ["company_features", { p_company: otherCo.id }]]) {
  const { error } = await sb.rpc(fn, args);
  check(`rpc ${fn}`, !error);
}
if (cap) {
  const { data } = await sb.storage.from("captures").createSignedUrl(cap.storage_path, 60);
  check("sign URL for colleague's capture", !!data?.signedUrl);
  const { data: dl } = await sb.storage.from("captures").download(cap.storage_path);
  check("download colleague's capture", !!dl);
}
{ const { data } = await sb.storage.from("captures").list(`${C}/${other.user_id}`); check("list colleague's capture folder", (data ?? []).length > 0); }
{ const { error } = await sb.storage.from("captures").upload(`${C}/${other.user_id}/x/evil.jpg`, new Blob(["x"]), { contentType: "image/jpeg" }); check("upload into colleague's folder", !error); }
{ const anonC = createClient(url, anon, { db: { schema: "dreampulse" }, auth: { persistSession: false } }); const { data } = await anonC.from("live_status").select("*").limit(1); check("anonymous live board", (data ?? []).length > 0); }
console.log(res.join("\n"));
const found = res.some((r) => r.startsWith("LEAK"));
console.log(found ? "\nRESULT: FINDINGS" : "\nRESULT: all refused");
process.exit(found ? 1 : 0);
