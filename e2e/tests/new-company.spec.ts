import { expect, test, type Browser, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { visitAll, watchErrors } from "./helpers";
import { loadEnv, stateFile } from "./env";

loadEnv();
const dbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const localDb = /\/\/(127\.0\.0\.1|localhost)/.test(dbUrl) && !!serviceKey;

/**
 * The whole first day, in order: a super admin creates a company with its admin, the admin signs in
 * for the first time and adds an employee, the employee signs in, clocks in and asks for leave, and the
 * admin approves it. Every account is new, so first-run screens and empty pages are covered too.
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
  await snap(page, `${label}-2-welcome`);
  await page.getByRole("button", { name: /Continue/ }).click();
  await expect(page).toHaveURL(home, { timeout: 30_000 });
  await expect(page.locator("h1").first()).toBeVisible();
  await snap(page, `${label}-3-home`);
  return page;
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
  await visitAll(adminPage, ["/app", "/app/live", "/app/people", "/app/teams", "/app/attendance", "/app/approvals", "/app/leave", "/app/shifts", "/app/projects", "/app/activity", "/app/captures", "/app/policies", "/app/devices", "/app/reports", "/app/download", "/app/audit", "/app/settings", "/account"]);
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
  const launch = sheet.getByRole("button", { name: "Launch" });
  if (await launch.count()) await launch.click();
  await snap(adminPage, "admin-4-employee");
  await sheet.getByRole("button", { name: "Create employee" }).click();
  await expect(sheet.getByText("Employee created")).toBeVisible({ timeout: 30_000 });
});

test("the new employee signs in, accepts the policy, clocks in and asks for leave", async ({ browser }) => {
  test.setTimeout(240_000);
  employeePage = await firstSignIn(browser, employee, /\/me/, "employee");
  const errors = watchErrors(employeePage);
  await employeePage.goto("/me/collected");
  await employeePage.getByRole("button", { name: /read|accept|acknowledge/i }).first().click();
  await expect(employeePage.getByText(/^Acknowledged/).first()).toBeVisible();
  await employeePage.goto("/me");
  await employeePage.getByRole("button", { name: "Clock in" }).click();
  await expect(employeePage.getByRole("button", { name: "Take a break" })).toBeVisible();
  await snap(employeePage, "employee-4-working");
  await employeePage.getByRole("button", { name: "Take a break" }).click();
  await employeePage.getByRole("button", { name: "Resume" }).click();
  await expect(employeePage.getByRole("button", { name: "Clock out" })).toBeVisible();
  await visitAll(employeePage, ["/me", "/me/timesheet", "/me/projects", "/me/captures", "/me/leave", "/me/requests", "/me/assistant", "/me/collected", "/me/devices", "/me/download", "/me/privacy", "/account"]);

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
  await snap(adminPage, "admin-5-live");
  await adminPage.goto("/app/approvals?tab=leave");
  await snap(adminPage, "admin-6-approvals");
  await adminPage.getByRole("button", { name: /approve/i }).first().click();
  const dialog = adminPage.getByRole("dialog");
  if (await dialog.isVisible().catch(() => false)) await dialog.getByRole("button", { name: /approve/i }).last().click();
  await employeePage.goto("/me/leave");
  await expect(employeePage.getByText("Approved").first()).toBeVisible();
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
});

test("the employee clocks out, and a correction reaches the admin", async () => {
  const page = employeePage;
  await page.goto("/me");
  await page.getByRole("button", { name: "Clock out" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Clock out" }).click();
  await expect(page.getByRole("button", { name: "Clock in" })).toBeVisible();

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
  await expect(adminPage.locator("#main").getByText("Forgot to start the timer")).toHaveCount(0);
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
