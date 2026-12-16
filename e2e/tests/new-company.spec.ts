import { expect, test, type Browser, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { visitAll, watchErrors } from "./helpers";
import { loadEnv, stateFile } from "./env";

loadEnv();
const dbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const localDb = /\/\/(127\.0\.0\.1|localhost)/.test(dbUrl) && !!serviceKey;

/**
 * The whole first day, in order: a super admin creates a company with its admin, the admin signs in
 * for the first time and adds an employee, the employee signs in, clocks in from the desktop app and asks
 * for leave, the admin approves it and invites the employee to a meeting. Every account is new, so first-run screens and empty pages are covered too.
 */
test.describe.configure({ mode: "serial" });

const stamp = Date.now().toString(36);
const company = { name: `E2E Company ${stamp}`, slug: `e2e-${stamp}` };
const admin = { name: "Nadia Fresh", email: `admin-${stamp}@e2e.example`, temp: "", password: `Admin-${stamp}-2026!` };
const employee = { name: "Omar Newhire", email: `omar-${stamp}@e2e.example`, temp: `Temp-${stamp}-2026!`, password: `Omar-${stamp}-2026!` };
const shots = process.env.E2E_SHOTS;
const snap = async (page: Page, name: string) => {
  if (shots) await page.screenshot({ path: `${shots}/flow-${name}.png`, fullPage: true });
};

async function firstSignIn(browser: Browser, who: typeof admin, home: RegExp, label: string) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.fill("#identifier", who.email);
  await page.fill("#password", who.temp);
  await page.click("button[type=submit]");
  await expect(page.getByRole("heading", { name: "Set your own password" })).toBeVisible({ timeout: 30_000 });
  await snap(page, `${label}-1-password`);
  const fields = page.locator("input[type=password]");
  for (let i = 0; i < (await fields.count()); i++) await fields.nth(i).fill(who.password);
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page.getByRole("heading", { name: /^Welcome/ })).toBeVisible({ timeout: 30_000 });
  await page.getByLabel("Full name").fill(who.name);
  await page.locator("#welcome-phone").fill("4155550123");
  // The new employee's birthday is today (28 years ago), so the wishes show up below.
  // "Today" in the company's time zone (the create-company form's default, Europe/Berlin).
  const [y, md] = [Number(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric" }).format(new Date())), new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date()).slice(4)];
  const today = `${y - 28}${md}`;
  await page.locator("#welcome-birthday").fill(label === "employee" ? today : "1990-05-20");
  await snap(page, `${label}-2-welcome`);
  await page.getByRole("button", { name: /Continue/ }).click();
  if (home.source.includes("me")) {
    // Employees accept the tracking notice once. Until then the desktop app cannot clock in.
    await expect(page.getByRole("heading", { name: "Before you start" })).toBeVisible({ timeout: 30_000 });
    if (label === "employee") expect((await (await desktopApp(who))("clock_in")).error?.message).toContain("accept the tracking notice");
    await snap(page, `${label}-2b-consent`);
    const agree = page.getByRole("button", { name: "Agree and continue" });
    await expect(agree).toBeDisabled();
    await page.getByLabel(/I understand and agree/).check();
    await agree.click();
  }
  await expect(page).toHaveURL(home, { timeout: 30_000 });
  await expect(page.locator("h1").first()).toBeVisible();
  await snap(page, `${label}-3-home`);
  return page;
}

/** The desktop app talks to the same database functions; the dashboard has no clock-in button. */
async function desktopApp(who: { email: string; password: string }) {
  const sb = createClient(dbUrl, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "", { auth: { persistSession: false }, db: { schema: "dreampulse" } }) as unknown as SupabaseClient;
  expect((await sb.auth.signInWithPassword({ email: who.email, password: who.password })).error).toBeNull();
  const { data } = await sb.auth.getUser();
  const { data: rows } = await sb.from("memberships").select("company_id").eq("user_id", data.user!.id);
  const p_company = rows![0]!.company_id as string;
  return (fn: "clock_in" | "start_break" | "resume_work" | "clock_out", args: Record<string, unknown> = {}) => sb.rpc(fn, { p_company, ...args });
}

let adminPage: Page;
let employeePage: Page;

test("super admin creates a company and its first admin", async ({ browser }) => {
  const ctx = await browser.newContext({ storageState: stateFile("super"), viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto("/platform/companies");
  await page.getByRole("button", { name: "New company" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Company name").fill(company.name);
  await sheet.getByLabel("Company code").fill(company.slug);
  await expect(sheet.getByText("Available", { exact: true })).toBeVisible();
  await sheet.getByLabel("Full name").fill(admin.name);
  await sheet.getByLabel("Email").fill(admin.email);
  await sheet.getByRole("switch", { name: /Require two-step/ }).click();
  await sheet.getByText("Temporary password").click();
  await snap(page, "super-1-create");
  await sheet.getByRole("button", { name: "Create company" }).click();
  await expect(sheet.getByText("Company created", { exact: true })).toBeVisible({ timeout: 30_000 });
  admin.temp = (await sheet.locator("code").innerText()).trim();
  await snap(page, "super-2-created");
  expect(admin.temp.length).toBeGreaterThanOrEqual(10);
  await ctx.close();
});

test("the new admin signs in, sets a password and lands on the setup checklist", async ({ browser }) => {
  test.setTimeout(240_000);
  adminPage = await firstSignIn(browser, admin, /\/app/, "admin");
  await expect(adminPage.getByRole("heading", { name: "Set up your workspace" })).toBeVisible();
  // A company with no data yet must not break any page.
  await visitAll(adminPage, ["/app", "/app/live", "/app/people", "/app/teams", "/app/attendance", "/app/approvals", "/app/leave", "/app/shifts", "/app/projects", "/app/activity", "/app/captures", "/app/policies", "/app/devices", "/app/reports", "/app/download", "/app/meetings", "/app/audit", "/app/settings", "/account"]);
});

test("the admin creates a project and an employee", async () => {
  await adminPage.goto("/app/projects");
  await adminPage.getByRole("button", { name: "New project" }).first().click();
  await adminPage.getByLabel("Name", { exact: true }).fill("Launch");
  await adminPage.getByLabel("Code", { exact: true }).fill("LNCH");
  await adminPage.getByRole("button", { name: "Create project" }).click();
  await expect(adminPage.getByText("Project created")).toBeVisible();

  await adminPage.goto("/app/people?new=1");
  const sheet = adminPage.getByRole("dialog");
  await sheet.getByLabel("Full name").fill(employee.name);
  await sheet.getByLabel("Work email").fill(employee.email);
  await sheet.getByText("Set a password", { exact: true }).click();
  await sheet.locator("#ne-password").fill(employee.temp);
  await sheet.getByRole("button", { name: "Launch" }).click();
  // Departments and shifts can be added from the end of their own lists, and are selected at once.
  await sheet.getByLabel("Department").click();
  await adminPage.getByRole("option", { name: "New department" }).click();
  await adminPage.locator("#qd-name").fill("Reception");
  await adminPage.getByRole("button", { name: "Create department" }).click();
  await expect(sheet.locator("#ne-dept")).toContainText("Reception");
  await sheet.locator("#ne-shift").click();
  await adminPage.getByRole("option", { name: "New shift" }).click();
  await adminPage.locator("#qs-name").fill("Early");
  await adminPage.locator("#qs-start").fill("07:00");
  await adminPage.locator("#qs-end").fill("15:30");
  await adminPage.getByRole("button", { name: "Create shift" }).click();
  await expect(sheet.locator("#ne-shift")).toContainText("Early · 07:00–15:30");
  await snap(adminPage, "admin-4-employee");
  await sheet.getByRole("button", { name: "Create employee" }).click();
  await expect(sheet.getByText("Employee created")).toBeVisible({ timeout: 30_000 });
});

test("the new employee signs in, accepts the tracking notice, clocks in and asks for leave", async ({ browser }) => {
  test.setTimeout(240_000);
  employeePage = await firstSignIn(browser, employee, /\/me/, "employee");
  const errors = watchErrors(employeePage);
  await employeePage.goto("/me/collected");
  await expect(employeePage.getByText(/^Accepted/).first()).toBeVisible();
  await employeePage.goto("/me");
  // A birthday wish signed by the company's admin.
  await expect(employeePage.getByRole("region", { name: "Birthday wish" })).toContainText(admin.name);
  await snap(employeePage, "employee-3b-birthday");
  // The dashboard only shows time; the clock itself is in the desktop app.
  const state = (text: string) => expect(employeePage.locator("#main").getByText(text, { exact: true }).first()).toBeVisible();
  await state("Not clocked in");
  await expect(employeePage.getByRole("button", { name: /clock (in|out)/i })).toHaveCount(0);
  await expect(employeePage.locator("#main").getByRole("link", { name: "Get the desktop app" })).toBeVisible();
  const app = await desktopApp(employee);
  expect((await app("clock_in", { p_source: "web" })).error?.message).toContain("desktop app");
  expect((await app("clock_in")).error).toBeNull();
  await employeePage.reload();
  await state("Working");
  await snap(employeePage, "employee-4-working");
  expect((await app("start_break")).error).toBeNull();
  await employeePage.reload();
  await state("On break");
  expect((await app("resume_work")).error).toBeNull();
  await visitAll(employeePage, ["/me", "/me/timesheet", "/me/projects", "/me/captures", "/me/leave", "/me/requests", "/me/assistant", "/me/collected", "/me/devices", "/me/download", "/me/meetings", "/me/privacy", "/account"]);

  // A day well past the notice period.
  await employeePage.goto("/me/leave");
  await employeePage.getByRole("button", { name: "Next month" }).click();
  await employeePage.getByRole("button", { name: "Next month" }).click();
  await employeePage.getByRole("gridcell", { name: /^(Tuesday|Wednesday) 1\d / }).first().click();
  await employeePage.locator("aside textarea").fill("Family visit");
  await snap(employeePage, "employee-5-leave");
  await employeePage.getByRole("button", { name: "Send request" }).click();
  await expect(employeePage.getByText("Pending").first()).toBeVisible();
  // Admin and platform areas stay closed to an employee.
  await employeePage.goto("/app/people");
  await expect(employeePage).toHaveURL(/\/me/);
  await employeePage.goto("/platform");
  await expect(employeePage).toHaveURL(/\/me/);
  expect(errors).toEqual([]);
});

test("the admin sees the employee live and approves the leave", async () => {
  await adminPage.goto("/app");
  await expect(adminPage.getByText(employee.name).first()).toBeVisible();
  await expect(adminPage.getByRole("heading", { name: `Today is ${employee.name.split(" ")[0]}’s birthday` })).toBeVisible();
  await snap(adminPage, "admin-5-live");
  await adminPage.goto("/app/approvals?tab=leave");
  await snap(adminPage, "admin-6-approvals");
  await adminPage.getByRole("button", { name: /approve/i }).first().click();
  const dialog = adminPage.getByRole("dialog");
  if (await dialog.isVisible().catch(() => false)) await dialog.getByRole("button", { name: /approve/i }).last().click();
  await employeePage.goto("/me/leave");
  await expect(employeePage.getByText("Approved").first()).toBeVisible();

  // The decision moves to the table under the queue.
  await adminPage.goto("/app/approvals?tab=leave");
  const row = adminPage.locator("#decided").getByRole("row", { name: new RegExp(employee.name) });
  await expect(row).toContainText("Approved");
  await expect(row).toContainText(admin.name);
  await adminPage.locator("#decided").getByRole("link", { name: "Declined" }).click();
  await expect(adminPage.getByText("Nothing declined yet.")).toBeVisible();
});

test("payroll: the super admin switches it on, the admin pays the employee, the employee sees the payslip", async ({ browser }) => {
  test.setTimeout(180_000);
  // Off for this plan until a super admin turns it on.
  await adminPage.goto("/app/payroll");
  await expect(adminPage).toHaveURL(/\/app\/locked/);
  const ctx = await browser.newContext({ storageState: stateFile("super"), viewport: { width: 1440, height: 900 } });
  const sup = await ctx.newPage();
  await sup.goto("/platform/companies");
  await sup.getByRole("link", { name: company.name }).first().click();
  await sup.getByRole("switch", { name: /Payroll/ }).click();
  await sup.getByRole("button", { name: "Save features" }).click();
  await expect(sup.getByText("Features saved")).toBeVisible();
  await ctx.close();

  await adminPage.goto("/app/payroll?tab=rates");
  await adminPage.getByRole("row", { name: new RegExp(employee.name) }).getByRole("button", { name: "Set rate" }).click();
  const rate = adminPage.getByRole("dialog");
  await rate.getByLabel(/Per hour/).fill("25");
  await rate.getByLabel("Applies from").fill(new Date(Date.now() - 86_400_000).toISOString().slice(0, 10));
  await rate.getByRole("button", { name: "Save rate" }).click();
  await expect(adminPage.getByRole("row", { name: new RegExp(employee.name) })).toContainText("$25.00");

  const today = new Date().toISOString().slice(0, 10);
  await adminPage.getByRole("button", { name: "New pay run" }).click();
  const run = adminPage.getByRole("dialog");
  await run.getByLabel("From").fill(today);
  await run.getByLabel("To").fill(today);
  await run.getByRole("button", { name: "Calculate pay" }).click();
  await expect(adminPage).toHaveURL(/\/app\/payroll\/[0-9a-f-]{36}/);
  const line = adminPage.getByRole("row", { name: new RegExp(employee.name) });
  await expect(line).toBeVisible();
  await line.getByRole("button", { name: /Adjust pay/ }).click();
  await adminPage.getByRole("dialog").getByLabel(/Bonus/).fill("50");
  await adminPage.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(line).toContainText("+$50.00");
  await snap(adminPage, "admin-8-payroll");
  const csv = await adminPage.request.get(`${adminPage.url()}/export`);
  expect(csv.headers()["content-type"]).toContain("text/csv");
  expect(await csv.text()).toContain(employee.name);

  // Drafts are private to admins.
  await employeePage.goto("/me/payslips");
  await expect(employeePage.locator("#main").getByText("No payslips yet")).toBeVisible();
  await adminPage.getByRole("button", { name: "Approve" }).click();
  await adminPage.getByRole("alertdialog").getByRole("button", { name: "Approve" }).click();
  await expect(adminPage.getByText("Approved", { exact: true }).first()).toBeVisible();
  await adminPage.getByRole("button", { name: "Mark as paid" }).click();
  await adminPage.getByRole("alertdialog").getByRole("button", { name: "Mark as paid" }).click();
  await expect(adminPage.getByText(/^Paid /).first()).toBeVisible();
  await employeePage.goto("/me/payslips");
  await expect(employeePage.getByRole("article", { name: "Payslip" })).toContainText("Bonus");
  await snap(employeePage, "employee-6-payslip");
});

test("payroll: rupees, weekly pay, policies and reminders", async () => {
  test.setTimeout(180_000);
  const dialog = adminPage.getByRole("dialog");
  // Currency and weekly pay.
  await adminPage.goto("/app/payroll?tab=rates");
  await adminPage.getByLabel("Paid in").click();
  await adminPage.getByRole("option", { name: /PKR/ }).click();
  await expect(adminPage.getByText(/Pay is now in PKR/)).toBeVisible();
  const row = adminPage.getByRole("row", { name: new RegExp(employee.name) });
  await expect(row).toContainText("PKR");
  await row.getByRole("button", { name: "Change" }).click();
  await dialog.getByRole("radio", { name: "Weekly" }).click();
  await dialog.getByLabel("Per week (PKR)").fill("15000");
  await dialog.getByRole("button", { name: "Save rate" }).click();
  await expect(row).toContainText("Weekly salary");
  await expect(row).toContainText("15,000.00");

  // Policies: add from a common rule, add by hand, edit, switch off, delete.
  await adminPage.goto("/app/payroll?tab=policies");
  await adminPage.getByRole("button", { name: /Three lates, half a day/ }).click();
  await expect(dialog.getByText("50% of a day’s pay for every 3 late arrivals, over 15 minutes.")).toBeVisible();
  await dialog.getByRole("button", { name: "Save policy" }).click();
  await expect(adminPage.getByText("Policy added").first()).toBeVisible();
  await adminPage.getByRole("button", { name: "Add policy" }).click();
  await dialog.getByLabel("Name").fill("Late fine");
  await dialog.getByLabel("Amount (PKR)").fill("500");
  await dialog.getByRole("button", { name: "Save policy" }).click();
  await expect(adminPage.getByRole("switch", { name: "Late fine is on" })).toBeChecked();
  await adminPage.getByRole("button", { name: "Edit Late fine" }).click();
  await dialog.getByLabel("Amount (PKR)").fill("750");
  await dialog.getByRole("button", { name: "Save policy" }).click();
  await expect(adminPage.locator("#main").getByText(/750\.00 for each late arrival/)).toBeVisible();
  await snap(adminPage, "admin-9-pay-policies");
  await employeePage.goto("/me/payslips");
  await expect(employeePage.locator("#main").getByText("Late fine")).toBeVisible();
  await adminPage.getByRole("switch", { name: "Late fine is on" }).click();
  await expect(adminPage.getByRole("switch", { name: "Late fine is on" })).not.toBeChecked();
  await employeePage.reload();
  await expect(employeePage.locator("#main").getByText("Three lates, half a day")).toBeVisible();
  await expect(employeePage.locator("#main").getByText("Late fine")).toHaveCount(0);
  await adminPage.getByRole("button", { name: "Delete Late fine" }).click();
  await adminPage.getByRole("alertdialog").getByRole("button", { name: "Delete policy" }).click();
  await expect(adminPage.getByRole("button", { name: "Edit Late fine" })).toHaveCount(0);

  // A weekly reminder for today shows on the dashboard until it is done.
  await adminPage.goto("/app/payroll?tab=reminders");
  await adminPage.getByRole("button", { name: "Add reminder" }).click();
  await dialog.getByLabel("Remind me to").fill("Check overtime");
  await dialog.getByRole("radio", { name: "Every week" }).click();
  await dialog.getByLabel("On").click();
  await adminPage.getByRole("option", { name: new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "Europe/Berlin" }).format(new Date()) }).click();
  await dialog.getByRole("button", { name: "Save reminder" }).click();
  await expect(adminPage.getByText("Reminder added").first()).toBeVisible();
  await snap(adminPage, "admin-10-pay-reminders");
  await adminPage.goto("/app");
  await adminPage.getByRole("button", { name: "Mark done: Check overtime" }).click();
  await expect(adminPage.getByRole("button", { name: "Mark done: Check overtime" })).toHaveCount(0);
});

test("an admin has no clock and no time of their own", async () => {
  await adminPage.goto("/me");
  await expect(adminPage).toHaveURL(/\/app/);
  expect((await (await desktopApp(admin))("clock_in")).error?.message).toContain("Admins do not clock in");
  await adminPage.goto("/app/attendance");
  await expect(adminPage.getByRole("row", { name: new RegExp(employee.name) })).toBeVisible();
  await expect(adminPage.getByRole("row", { name: new RegExp(admin.name) })).toHaveCount(0);
});

test("the admin plans a meeting and the employee is told and can join", async () => {
  const page = adminPage;
  await page.goto("/app/meetings");
  await page.getByRole("button", { name: "New meeting" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title").fill("Kick-off");
  await dialog.getByLabel("Date").fill(new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10));
  await dialog.getByLabel("Starts").fill("10:00");
  await dialog.locator("#mt-link").fill("meet.google.com/abc-defg-hij");
  await dialog.getByRole("button", { name: employee.name }).click();
  // The employee is on another page: the message appears without a reload.
  await employeePage.goto("/me/timesheet");
  await employeePage.waitForTimeout(2500); // let the live connection open
  await dialog.getByRole("button", { name: "Create and notify" }).click();
  await expect(page.locator("#main").getByText("Kick-off", { exact: true })).toBeVisible();
  await snap(page, "admin-7-meetings");
  await expect(employeePage.getByText("You have a new meeting")).toBeVisible({ timeout: 15_000 });

  await employeePage.goto("/me");
  await expect(employeePage.locator("#main").getByText("Kick-off")).toBeVisible();
  await employeePage.goto("/me/meetings");
  const join = employeePage.getByRole("link", { name: "Join Kick-off" });
  await expect(join).toHaveAttribute("href", "https://meet.google.com/abc-defg-hij");
  await employeePage.context().route("https://meet.google.com/**", (r) => r.fulfill({ body: "meeting" }));
  const [tab] = await Promise.all([employeePage.waitForEvent("popup"), join.click()]);
  await tab.close();
  await expect(async () => {
    await page.goto("/app/meetings");
    await expect(page.getByText("1 of 1 joined")).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 20_000 });

  await page.getByRole("button", { name: "Actions for Kick-off" }).click();
  await page.getByRole("menuitem", { name: "Cancel meeting" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancel meeting" }).click();
  await expect(page.getByText("No meetings planned")).toBeVisible();
  await employeePage.goto("/me/meetings");
  await expect(join).toHaveCount(0);
});

test("the admin creates, edits and deletes a team and a department", async () => {
  test.setTimeout(120_000);
  const page = adminPage;
  await page.goto("/app/teams");
  await page.getByRole("button", { name: "New team" }).first().click();
  await page.locator("#team-name").fill("Support");
  await page.getByRole("dialog").getByRole("button", { name: employee.name }).click();
  await page.getByRole("button", { name: "Create team" }).click();
  await expect(page.getByRole("button", { name: "Edit Support" })).toBeVisible();
  // The form is empty again for the next team.
  await page.getByRole("button", { name: "New team" }).first().click();
  await expect(page.locator("#team-name")).toHaveValue("");
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Edit Support" }).click();
  await page.locator("#team-name").fill("Guest support");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Edit Guest support" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete team" }).click();
  await expect(page.getByRole("button", { name: "Edit Guest support" })).toHaveCount(0);

  await page.getByRole("link", { name: /^Departments/ }).click();
  for (const name of ["Operations", "Temporary"]) {
    await page.getByRole("button", { name: "New department" }).first().click();
    await page.locator("#dept-name").fill(name);
    await page.getByRole("button", { name: "Create", exact: true }).click();
    await expect(page.getByRole("button", { name: `Rename ${name}` })).toBeVisible();
  }
  await page.getByRole("button", { name: "Rename Temporary" }).click();
  await page.getByRole("dialog").getByLabel("Name").fill("Short lived");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Delete Short lived" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("button", { name: "Delete Short lived" })).toHaveCount(0);
});

test("the admin edits an employee and adds a shift", async () => {
  const page = adminPage;
  await page.goto("/app/people");
  await page.getByRole("button", { name: `Actions for ${employee.name}` }).click();
  await page.getByRole("menuitem", { name: "Edit details" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Job title").fill("Guest lead");
  await dialog.getByLabel("Department").click();
  await page.getByRole("option", { name: "Operations" }).click();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("row", { name: new RegExp(employee.name) })).toContainText("Operations");

  await page.goto("/app/shifts");
  await page.getByRole("button", { name: "New shift" }).first().click();
  await page.locator("#sh-name").fill("Evening");
  await page.locator("#sh-start").fill("14:00");
  await page.locator("#sh-end").fill("22:00");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("button", { name: "Edit Evening" })).toBeVisible();

  // One person's own timetable, set from their page.
  await page.goto("/app/people");
  await page.getByRole("link", { name: new RegExp(employee.name) }).first().click();
  await page.getByRole("button", { name: "Change timetable" }).click();
  const tt = page.getByRole("dialog");
  await tt.getByRole("radio", { name: "Own hours" }).click();
  await tt.locator("#sched-start").fill("10:00");
  await tt.locator("#sched-end").fill("18:00");
  await tt.getByRole("button", { name: "Save timetable" }).click();
  await expect(tt).toHaveCount(0);
  await expect(page.getByRole("list", { name: "Working hours by day" })).toContainText("10:00");
  await snap(page, "admin-7b-timetable");
  await page.getByRole("button", { name: "Change timetable" }).click();
  await page.getByRole("dialog").getByRole("radio", { name: "Company shift" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Save timetable" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("list", { name: "Working hours by day" })).not.toContainText("10:00");
});

test("the employee clocks out, and a correction reaches the admin", async () => {
  const page = employeePage;
  await page.goto("/me");
  expect((await (await desktopApp(employee))("clock_out")).error).toBeNull();
  await page.reload();
  await expect(page.locator("#main").getByText("Not clocked in", { exact: true })).toBeVisible();

  await page.goto("/me/timesheet");
  await page.getByRole("button", { name: "Request correction" }).click();
  const dialog = page.getByRole("dialog");
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  await dialog.locator("#work_date").fill(yesterday);
  await dialog.locator("#from").fill("10:00");
  await dialog.locator("#to").fill("11:30");
  await dialog.locator("#reason").fill("Forgot to start the timer");
  await dialog.locator("button[type=submit]").click();
  await expect(dialog).toHaveCount(0);

  await adminPage.goto("/app/approvals?tab=corrections");
  await expect(adminPage.locator("#main").getByText("Forgot to start the timer")).toBeVisible();
  await adminPage.getByRole("button", { name: /approve/i }).first().click();
  const confirm = adminPage.getByRole("dialog");
  if (await confirm.isVisible().catch(() => false)) await confirm.getByRole("button", { name: /approve/i }).last().click();
  await expect(adminPage.locator("#main").getByRole("button", { name: /approve/i })).toHaveCount(0);
  await expect(adminPage.locator("#decided").getByText("Forgot to start the timer")).toBeVisible();
  await adminPage.goto("/app/attendance");
  await expect(adminPage.getByRole("row", { name: new RegExp(employee.name) })).toContainText("1h 30m");
});

test("an email left over from an older version can be added", async ({ browser }) => {
  test.skip(!localDb, "needs the local database");
  const email = `old-${stamp}@e2e.example`;
  const db = createClient(dbUrl, serviceKey, { auth: { persistSession: false } });
  expect((await db.auth.admin.createUser({ email, password: `Old-${stamp}-2020!`, email_confirm: true })).error).toBeNull();
  await adminPage.goto("/app/people?new=1");
  const sheet = adminPage.getByRole("dialog");
  await sheet.getByLabel("Full name").fill("Olive Returning");
  await sheet.getByLabel("Work email").fill(email);
  await sheet.getByRole("button", { name: "Create employee" }).click();
  await expect(sheet.getByText("Employee created")).toBeVisible({ timeout: 30_000 });
  const temp = (await sheet.locator("code").last().innerText()).trim();
  const who = { name: "Olive Returning", email, temp, password: `Olive-${stamp}-2026!` };
  const page = await firstSignIn(browser, who, /\/me/, "returning");
  await page.context().close();
});

test("a password reset and a deactivation sign the employee out", async () => {
  const act = async (item: string, confirm: string) => {
    await adminPage.goto("/app/people");
    await adminPage.getByRole("button", { name: `Actions for ${employee.name}` }).click();
    await adminPage.getByRole("menuitem", { name: item }).click();
    await adminPage.getByRole("alertdialog").getByRole("button", { name: confirm }).click();
  };
  await act("Reset password", "Reset password");
  await expect(adminPage.getByText("Temporary password")).toBeVisible();
  const temp = (await adminPage.getByRole("dialog").locator("code").innerText()).trim();
  await employeePage.goto("/me");
  await expect(employeePage).toHaveURL(/\/login/);

  await employeePage.fill("#identifier", employee.email);
  await employeePage.fill("#password", temp);
  await employeePage.click("button[type=submit]");
  await expect(employeePage.getByRole("heading", { name: "Set your own password" })).toBeVisible({ timeout: 30_000 });

  await act("Deactivate", "Deactivate");
  await expect(adminPage.getByRole("button", { name: `Actions for ${employee.name}` })).toHaveCount(0);
  await employeePage.goto("/me");
  await expect(employeePage).toHaveURL(/\/login|\/no-access/);
});

test("signing out closes the session", async () => {
  await adminPage.goto("/app");
  await adminPage.getByRole("button", { name: "Sign out" }).click();
  await expect(adminPage).toHaveURL(/\/login/);
  await adminPage.goto("/app");
  await expect(adminPage).toHaveURL(/\/login/);
});
