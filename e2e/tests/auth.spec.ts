import { expect, test } from "@playwright/test";
import { expectAccessible } from "./helpers";
import { USERS, stateFile } from "./env";

test.describe("signed out", () => {
  test("protected areas send you to log in", async ({ page }) => {
    for (const p of ["/app", "/me", "/platform", "/account"]) {
      await page.goto(p);
      await expect(page, p).toHaveURL(/\/login\?next=/);
    }
  });

  test("wrong password shows one generic message", async ({ page }) => {
    await page.goto("/login");
    await page.fill("#identifier", USERS.employee);
    await page.fill("#password", "definitely-not-the-password");
    await page.click("button[type=submit]");
    await expect(
      page.getByText("That email, username or password is not right."),
    ).toBeVisible();
    await page.fill("#identifier", "nobody-here@example.com");
    await page.click("button[type=submit]");
    await expect(
      page.getByText("That email, username or password is not right."),
    ).toBeVisible();
  });

  test("login page is accessible", async ({ page }, info) => {
    await page.goto("/login");
    await expectAccessible(page, info);
  });
});

test.describe("role routing", () => {
  test.describe("employee", () => {
    test.use({ storageState: stateFile("employee") });
    test("cannot open admin or platform areas", async ({ page }) => {
      await page.goto("/app");
      await expect(page).not.toHaveURL(/\/app(\/|$)/);
      await page.goto("/platform");
      await expect(page).not.toHaveURL(/\/platform/);
    });
  });
  test.describe("admin", () => {
    test.use({ storageState: stateFile("admin") });
    test("cannot open the platform console", async ({ page }) => {
      await page.goto("/platform");
      await expect(page).not.toHaveURL(/\/platform/);
    });
  });
});
