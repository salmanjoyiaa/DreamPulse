import { expect, test } from "@playwright/test";
import { expectAccessible, visitAll } from "./helpers";
import { stateFile } from "./env";

test.use({ storageState: stateFile("super") });

const PAGES = [
  "/platform",
  "/platform/companies",
  "/platform/revenue",
  "/platform/quotes",
  "/platform/provisioning",
  "/platform/policies",
  "/platform/health",
  "/platform/storage",
  "/platform/jobs",
  "/platform/audit",
  "/platform/access",
  "/platform/privacy",
  "/platform/plans",
  "/platform/settings/seed-data",
  "/platform/settings/general",
  "/platform/download",
];

test("every platform page renders", async ({ page }) => {
  test.setTimeout(180_000);
  await visitAll(page, PAGES);
});

test("overview is accessible", async ({ page }, info) => {
  await page.goto("/platform");
  await expectAccessible(page, info);
});

test("company slug availability is checked", async ({ page }) => {
  await page.goto("/platform/companies?new=1");
  await page.getByLabel("Company code").fill("dream-stays");
  await expect(page.getByText("Taken", { exact: true })).toBeVisible();
  await page.getByLabel("Company code").fill(`e2e-free-${Date.now()}`);
  await expect(page.getByText("Available", { exact: true })).toBeVisible();
});

test("deleting demo data needs the typed phrase", async ({ page }) => {
  await page.goto("/platform/settings/seed-data");
  const del = page.getByRole("button", { name: "Delete all demo data" });
  test.skip(
    (await del.count()) === 0 || (await del.isDisabled()),
    "no demo data loaded",
  );
  await del.click();
  const dialog = page.getByRole("dialog");
  const submit = dialog.getByRole("button", { name: "Delete demo data" });
  await expect(submit).toBeDisabled();
  await dialog.getByRole("textbox").fill("delete demo data");
  await expect(submit).toBeDisabled();
  await dialog.getByRole("button", { name: "Cancel" }).click();
});

test("company page shows feature switches and add admin", async ({ page }) => {
  await page.goto("/platform/companies");
  await page.locator("a[href^='/platform/companies/']").first().click();
  await expect(page.getByRole("heading", { name: "Features" })).toBeVisible();
  await expect(page.getByRole("switch").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Add admin" })).toBeVisible();
});

test("platform settings validate the contact email", async ({ page }) => {
  await page.goto("/platform/settings/general");
  const email = page.getByLabel("Sales contact email");
  const before = await email.inputValue();
  await email.fill("not-an-email");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Enter a valid email").first()).toBeVisible();
  await email.fill(before);
});

test("super admins can be listed and added from access reviews", async ({ page }) => {
  await page.goto("/platform/access");
  await expect(page.getByRole("button", { name: "Add super admin" })).toBeVisible();
  await expect(page.getByText("you", { exact: true })).toBeVisible();
});

test("quotation requests can be worked from the inbox", async ({ page }) => {
  await page.goto("/platform/quotes?tab=all");
  await expect(page.getByRole("heading", { name: "Quotations" })).toBeVisible();
  const card = page.locator("li.card").first();
  if (await card.count()) {
    await expect(card.getByRole("link", { name: /@/ })).toBeVisible();
    await expect(card.getByRole("button", { name: /Notes & price/ })).toBeVisible();
  }
});
