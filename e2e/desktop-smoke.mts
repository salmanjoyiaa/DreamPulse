/**
 * Opens the built Windows app (WebView2), signs in, accepts the one-time tracking notice, clocks in,
 * takes a break, clocks out (which locks the app) and continues with one click. Catches what unit tests cannot: missing native permissions, a blocked plugin, a bad bundle.
 *
 *   node --experimental-strip-types desktop-smoke.mts <path to exe>
 *
 * Every request is answered here, so no server is touched. To run against the local stack instead, use a
 * build made for it and set SMOKE_EMAIL and SMOKE_PASSWORD.
 */
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { chromium, expect, type Browser, type Route } from "@playwright/test";

const exe = resolve(process.argv[2] ?? "");
const email = process.env.SMOKE_EMAIL;
const password = process.env.SMOKE_PASSWORD;
const live = !!email && !!password;
const PORT = 9333;
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const calls: { fn: string; body: Record<string, unknown> }[] = [];
let consentAt: string | null = null;

type Entry = { kind: string; project_id: string | null; started_at: string; ended_at: string | null };
const entries: Entry[] = [];
/** The app trusts the server's record once its queue is empty, so the stand-in has to keep one. */
function record(fn: string, at: string) {
  const kind = { clock_in: "work", resume_work: "work", start_break: "break", pause_tracking: "idle", clock_out: null }[fn];
  if (kind === undefined) return;
  const open = entries.find((e) => !e.ended_at);
  if (open) open.ended_at = at;
  if (kind) entries.push({ kind, project_id: null, started_at: at, ended_at: null });
}

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const exp = Math.floor(Date.now() / 1000) + 3600;
const token = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: id(1), role: "authenticated", aud: "authenticated", exp })}.${b64({ s: 1 })}`;
// Nobody touches the keyboard during the test, so the automatic break must stay out of the way.
const policy = {
  id: id(4), company_id: id(2), version: 1, status: "active", idle_warning_seconds: 80_000, auto_break_seconds: 86_000, auto_resume: true, backdate_idle: false,
  screenshots_enabled: false, capture_interval_minutes: 5, retention_days: 7, track_apps: true, work_window_only: true, skip_private_windows: true, track_websites: true,
};

/** Stand-in for the website and the database. */
async function answer(route: Route) {
  const req = route.request();
  const url = new URL(req.url());
  if (url.hostname === "tauri.localhost" || url.hostname === "ipc.localhost" || !url.protocol.startsWith("http")) return route.fallback();
  const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
  const json = (body: unknown, status = 200) => route.fulfill({ status, headers, contentType: "application/json", body: JSON.stringify(body) });
  const p = url.pathname;
  if (p.endsWith("/api/desktop/session")) return json({ access_token: token, refresh_token: "smoke", expires_at: exp });
  if (p.endsWith("/auth/v1/user")) return json({ id: id(1), aud: "authenticated", role: "authenticated", email: "smoke@example.test", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() });
  const rpc = p.match(/\/rpc\/(\w+)$/)?.[1];
  if (rpc) {
    calls.push({ fn: rpc, body: (req.postDataJSON() ?? {}) as Record<string, unknown> });
    record(rpc, String(calls.at(-1)!.body.p_at));
    if (rpc === "my_context") return json({ user_id: id(1), profile: { full_name: "Sam Smoke", date_of_birth: null }, memberships: [{ company_id: id(2), company_name: "Smoke Test Co", company_slug: "smoke", timezone: "Europe/London", role: "employee", username: "sam", monitoring_consent_at: consentAt }] });
    if (rpc === "give_monitoring_consent") return json((consentAt = new Date().toISOString()));
    if (rpc === "enroll_device") return json({ id: id(3), status: "active" });
    if (rpc === "heartbeat") return json({ device_status: "active", policy });
    return json({});
  }
  if (p.endsWith("/time_entries")) return json(entries);
  if (p.endsWith("/capture_policies")) return json([policy]);
  return json([]);
}

async function connect(): Promise<Browser> {
  for (let i = 0; ; i++) {
    try {
      return await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`);
    } catch (e) {
      if (i > 60) throw e;
      await new Promise((r) => setTimeout(r, 500));
    }
  }
}

const app = spawn(exe, [], { env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT}` }, stdio: "ignore" });
let browser: Browser | undefined;
let ok = false;
try {
  browser = await connect();
  const context = browser.contexts()[0]!;
  await expect.poll(() => context.pages().length, { timeout: 20_000 }).toBeGreaterThan(0);
  const page = context.pages()[0]!;
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  if (!live) await context.route("**/*", answer);

  try {
    await page.getByLabel("Email or company / username").fill(email ?? "smoke@example.test");
    await page.getByLabel("Password").fill(password ?? "not-a-real-password");
    await page.getByRole("button", { name: "Sign in" }).click();

    const agree = page.getByRole("button", { name: "Agree and start" });
    const clockIn = page.getByRole("button", { name: "Clock in" });
    await expect(agree.or(clockIn)).toBeVisible({ timeout: 20_000 });
    if (await agree.isVisible()) {
      await page.getByRole("checkbox").check();
      await agree.click();
    }
    await clockIn.click();
    await expect(page.locator("#main").getByText("Working", { exact: true })).toBeVisible();
    await expect(page.getByText(/Synced \d/)).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(live ? Number(process.env.SMOKE_WORK_MS ?? 5000) : 2000);
    if (process.env.SMOKE_SHOT) await page.screenshot({ path: process.env.SMOKE_SHOT });
    await page.getByRole("button", { name: /^(Take a break|Break)\b/ }).click();
    await expect(page.locator("#main").getByText("On a break", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Clock out" }).click();
    // Clocking out signs the person out of the tracker; one click brings them back.
    await expect(page.getByText("You are clocked out. Nothing is recorded now.")).toBeVisible({ timeout: 20_000 });
    await page.getByRole("button", { name: /^Continue as/ }).click();
    await expect(page.getByRole("button", { name: "Clock in" })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText("Offline queue empty")).toBeAttached({ timeout: 20_000 });

    if (!live) {
      const needed = ["enroll_device", ...(live ? [] : ["give_monitoring_consent"]), "clock_in", "start_break", "clock_out"];
      await expect.poll(() => needed.filter((fn) => !calls.some((c) => c.fn === fn)), { message: "requests never sent", timeout: 20_000 }).toEqual([]);
      const device = calls.find((c) => c.fn === "enroll_device")!.body;
      expect(device.p_os).toBe("windows");
      expect(device.p_name, "the computer name is readable").not.toBe("Computer");
    }
    expect(problems, "errors in the app window").toEqual([]);
    ok = true;
    console.log("Desktop app: signed in, accepted the notice, clocked in, took a break, clocked out and continued.");
  } catch (e) {
    console.log("Errors:", problems);
    console.log("On screen:", (await page.locator("body").innerText().catch(() => "")).slice(0, 800));
    throw e;
  }
} finally {
  await browser?.close().catch(() => {});
  app.kill();
}
process.exit(ok ? 0 : 1);
