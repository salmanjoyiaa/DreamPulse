import { expect, test } from "@playwright/test";
import { expectAccessible, visitAll } from "./helpers";
import { stateFile } from "./env";

test.use({ storageState: stateFile("employee") });

test("every employee page renders", async ({ page }) => {
  await visitAll(page, [
    "/me",
    "/me/timesheet",
    "/me/payslips",
    "/me/projects",
    "/me/leave",
    "/me/requests",
    "/me/captures",
    "/me/meetings",
    "/me/collected",
    "/me/devices",
    "/me/privacy",
    "/me/download",
    "/account",
  ]);
});

test("the employee can read what is collected", async ({ page }) => {
  await page.goto("/me/collected");
  await expect(page.getByText(/never/i).first()).toBeVisible();
  await expect(page.getByText("Keystrokes or typed text")).toBeVisible();
});

test("today is accessible", async ({ page }, info) => {
  await page.goto("/me");
  await expectAccessible(page, info);
});

test("the leave planner checks dates against the policy", async ({ page }) => {
  await page.goto("/me/leave");
  const grid = page.getByRole("grid", { name: /Leave calendar for/ });
  await expect(grid).toBeVisible();
  await page.getByRole("button", { name: "Next month" }).click();
  await page.getByRole("button", { name: "Next month" }).click();
  // Pick the first weekday cell of that month as a one-day request.
  const day = grid.locator("button:not([disabled])").nth(9);
  await day.click();
  await day.click();
  await expect(page.getByText(/working day/)).toBeVisible();
  await expect(page.getByText(/No overlap with your other leave|outside policy/).first()).toBeVisible();
});

test("onboarding is done once and skipped afterwards", async ({ page }) => {
  await page.goto("/me");
  await expect(page).toHaveURL(/\/me$/);
});
