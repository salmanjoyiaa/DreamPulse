import { test, expect } from "@playwright/test";

test("marketing homepage loads", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "DreamPulse" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Pricing" })).toBeVisible();
  await expect(page.getByText("Download desktop")).toHaveCount(0);
});

test("login page available", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText(/email|password|sign in/i).first()).toBeVisible();
});
