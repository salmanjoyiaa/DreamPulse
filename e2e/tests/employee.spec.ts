import { expect, test } from "@playwright/test";
import { expectAccessible, visitAll } from "./helpers";
import { stateFile } from "./env";

test.use({ storageState: stateFile("employee") });

test("every employee page renders", async ({ page }) => {
  await visitAll(page, [
    "/me",
    "/me/timesheet",
    "/me/projects",
    "/me/leave",
    "/me/requests",
    "/me/captures",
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
