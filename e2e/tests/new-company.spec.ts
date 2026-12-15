import { expect, test, type Browser, type Page } from "@playwright/test";
import { visitAll, watchErrors } from "./helpers";
import { stateFile } from "./env";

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

test("signing out closes the session", async () => {
  await adminPage.goto("/app");
  await adminPage.getByRole("button", { name: "Sign out" }).click();
  await expect(adminPage).toHaveURL(/\/login/);
  await adminPage.goto("/app");
  await expect(adminPage).toHaveURL(/\/login/);
});
