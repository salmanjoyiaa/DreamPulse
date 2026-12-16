import { expect, test } from "@playwright/test";
import { expectAccessible, visitAll } from "./helpers";
import { stateFile } from "./env";

test.use({ storageState: stateFile("admin") });

const PAGES = [
  "/app",
  "/app/live",
  "/app/people",
  "/app/teams",
  "/app/meetings",
  "/app/attendance",
  "/app/approvals",
  "/app/leave",
  "/app/shifts",
  "/app/projects",
  "/app/activity",
  "/app/captures",
  "/app/policies",
  "/app/payroll",
  "/app/payroll?tab=rates",
  "/app/payroll?tab=policies",
  "/app/payroll?tab=reminders",
  "/app/payroll?tab=settings",
  "/app/devices",
  "/app/reports",
  "/app/audit",
  "/app/settings",
  "/app/download",
];

test("every admin page renders", async ({ page }) => {
  test.setTimeout(180_000);
  await visitAll(page, PAGES);
});

test("dashboard is accessible", async ({ page }, info) => {
  await page.goto("/app");
  await expectAccessible(page, info);
});

test("people search filters the list", async ({ page }) => {
  await page.goto("/app/people?q=daniel");
  await expect(
    page.getByRole("link", { name: /Daniel Reyes/ }).first(),
  ).toBeVisible();
});

test("an admin opens a capture straight away, without a reason", async ({ page }) => {
  await page.goto("/app/captures");
  const open = page.getByRole("button", { name: /^Open capture of/ }).first();
  test.skip((await open.count()) === 0, "no captures in this dataset");
  await open.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Reason")).toHaveCount(0);
  await expect(dialog.getByRole("img", { name: /^Screen capture of/ })).toBeVisible();
});

test("timesheet export downloads a CSV", async ({ page }) => {
  const res = await page.request.get("/api/export/timesheet");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("text/csv");
  expect((await res.text()).slice(0, 200)).toMatch(/Date|Person|Name/);
});

test("apps and websites exports are CSV with time per person", async ({ page }) => {
  for (const [kind, column] of [["apps", "App"], ["sites", "Website"]] as const) {
    const res = await page.request.get(`/api/export/${kind}`);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/csv");
    const head = (await res.text()).split("\n")[0]!;
    expect(head).toContain(column);
    expect(head).toContain("Hours");
  }
});

test("desktop download is offered inside the dashboard", async ({ page }) => {
  await page.goto("/app/download");
  await expect(page.getByRole("heading", { name: "Desktop app" })).toBeVisible();
  // A real link once a release is published; before that the page says so and the button is disabled.
  const link = page.getByRole("link", { name: /Download for Windows/ });
  const notYet = page.getByText("The installers are not published yet");
  await expect(link.or(notYet).first()).toBeVisible();
  if (await link.count()) await expect(link).toHaveAttribute("href", /^https:\/\/.+\.(exe|msi)$/);
  else await expect(page.getByRole("button", { name: "Not available yet" }).first()).toBeDisabled();
});

test("a project can be created, edited and deleted", async ({ page }) => {
  const name = `E2E project ${Date.now().toString(36)}`;
  await page.goto("/app/projects");
  await page.getByRole("button", { name: "New project" }).click();
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Code", { exact: true }).fill(`E${Date.now().toString(36).slice(-5).toUpperCase()}`);
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.getByText("Project created")).toBeVisible();

  await page.getByRole("button", { name: `Edit ${name}` }).click();
  await page.getByLabel("Monthly budget (hours)").fill("40");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Project saved")).toBeVisible();

  await page.getByRole("button", { name: `Edit ${name}` }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete project" }).click();
  await expect(page.getByText("Project deleted")).toBeVisible();
  await expect(page.getByRole("button", { name: `Edit ${name}` })).toHaveCount(0);
});

test("an employee can be created, deactivated and deleted permanently", async ({ page }) => {
  const stamp = Date.now().toString(36);
  const name = `E2E Person ${stamp}`;
  await page.goto("/app/people");
  await page.getByRole("button", { name: "New employee" }).click();
  const sheet = page.getByRole("dialog");
  test.skip(!(await sheet.isVisible().catch(() => false)), "no free seats in this dataset");
  await sheet.getByLabel("Full name").fill(name);
  await sheet.getByLabel("Username").fill(`e2e-${stamp}`);
  await sheet.getByRole("button", { name: "Create employee" }).click();
  await expect(sheet.getByText("Employee created")).toBeVisible();
  await sheet.getByRole("button", { name: "Done" }).click();

  await page.getByRole("button", { name: `Actions for ${name}` }).click();
  await page.getByRole("menuitem", { name: "Deactivate" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Deactivate" }).click();
  // The open dialog hides the page from role queries, so wait for it to close first.
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  // Wait for the person to leave the Active list. (The word "Deactivated" is always on the page: it is a tab.)
  await expect(page.getByRole("button", { name: `Actions for ${name}` })).toHaveCount(0);

  await page.goto(`/app/people?status=deactivated&q=${encodeURIComponent(name)}`);
  await page.getByRole("button", { name: `Actions for ${name}` }).click();
  await page.getByRole("menuitem", { name: "Delete permanently" }).click();
  const confirm = page.getByRole("alertdialog");
  await confirm.getByLabel("Reason").fill("End-to-end test clean-up");
  await confirm.getByLabel(/Type DELETE/).fill("DELETE");
  await confirm.getByRole("button", { name: "Delete permanently" }).click();
  await expect(page.getByText("Deleted permanently")).toBeVisible();
  await page.goto(`/app/people?status=deactivated&q=${encodeURIComponent(name)}`);
  await expect(page.getByRole("button", { name: `Actions for ${name}` })).toHaveCount(0);
});

test("the overview shows the team pulse", async ({ page }) => {
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "Team pulse" })).toBeVisible();
});

test("leave register and summary download as CSV", async ({ page }) => {
  for (const kind of ["leave", "leave_summary"]) {
    const res = await page.request.get(`/api/export/${kind}`);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/csv");
    const head = (await res.text()).split("\n")[0];
    expect(head).toContain(kind === "leave" ? "Decision" : "Approved unpaid days");
  }
});
