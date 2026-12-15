import { expect, test } from "@playwright/test";
import { expectAccessible, visitAll } from "./helpers";

const PAGES = [
  "/",
  "/pricing",
  "/security",
  "/what-we-collect",
  "/demo",
  "/blog",
  "/blog/automatic-breaks",
  "/legal/privacy",
  "/legal/terms",
];

test("every marketing page renders", async ({ page }) => {
  await visitAll(page, PAGES);
});

for (const p of ["/", "/pricing", "/what-we-collect", "/demo"]) {
  test(`${p} has no serious accessibility violations`, async ({
    page,
  }, info) => {
    await page.goto(p);
    await expectAccessible(page, info);
  });
}

test("home links to the core journeys", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    /Reliable workforce data/,
  );
  await page.getByRole("link", { name: "Book a demo" }).first().click();
  await expect(page).toHaveURL(/\/demo/);
});

test("what we collect lists what is never collected", async ({ page }) => {
  await page.goto("/what-we-collect");
  await expect(page.getByText("Keystrokes or typed text")).toBeVisible();
  await expect(page.getByText("Clipboard contents")).toBeVisible();
});

test("unknown pages return a branded 404", async ({ page }) => {
  const res = await page.goto("/this-does-not-exist");
  expect(res?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "This page flatlined." }),
  ).toBeVisible();
});

test.describe("demo form", () => {
  // A fresh documentation-range address per run, so the 5-per-hour limit is not hit by repeated local runs.
  // Hosting platforms overwrite this header, so it cannot bypass the limit in production.
  test.use({
    extraHTTPHeaders: {
      "x-forwarded-for": `203.0.113.${Math.floor(Math.random() * 250) + 1}`,
    },
  });
  test("validates, then accepts a request", async ({ page }) => {
    await page.goto("/demo");
    await page.getByRole("button", { name: "Request a demo" }).click();
    await expect(page.getByText("Enter your name")).toBeVisible();
    const form = page.locator("form");
    await form.getByLabel("Your name").fill("E2E Tester");
    await form.getByLabel("Work email").fill(`e2e+${Date.now()}@example.com`);
    await form.getByLabel("Company").fill("E2E Testing Ltd");
    await page.getByLabel("Team size").click();
    await page.getByRole("option", { name: "11-50 people" }).click();
    await page.getByRole("button", { name: "Request a demo" }).click();
    await expect(page.getByText("Thanks, we have it.")).toBeVisible();
  });
});

test("sitemap and robots are served", async ({ request }) => {
  const sm = await request.get("/sitemap.xml");
  expect(sm.ok()).toBeTruthy();
  expect(await sm.text()).toContain("/pricing");
  const rb = await request.get("/robots.txt");
  expect(await rb.text()).toContain("Disallow: /app");
});

test("mobile menu opens", async ({ page, isMobile }) => {
  test.skip(!isMobile, "mobile only");
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(
    page.locator("#site-menu").getByRole("link", { name: "Pricing" }),
  ).toBeVisible();
});

test("installers are not offered to signed-out visitors", async ({ page }) => {
  await page.goto("/download");
  await expect(page).toHaveURL(/\/login\?next=%2Fme%2Fdownload/);
  for (const p of ["/", "/pricing"]) {
    await page.goto(p);
    await expect(page.locator("a[href*='releases'], a[href$='.exe'], a[href$='.dmg'], a[href*='/download']")).toHaveCount(0);
  }
});

test("pricing asks for a quotation, not a price", async ({ page }) => {
  await page.goto("/pricing");
  await expect(page.getByRole("link", { name: /Request a quote/ })).toHaveCount(3);
  await expect(page.locator("main")).not.toContainText(/\$\d+/);
});

test("the quotation form validates, then sends", async ({ page }) => {
  await page.goto("/pricing#quote");
  const send = page.getByRole("button", { name: "Request a quotation" });
  await send.click();
  await expect(page.getByText("Enter a valid number for the selected country")).toBeVisible();
  await page.getByLabel("Full name").fill("Quote Tester");
  await page.getByLabel("Work email").fill(`quote+${Date.now()}@example.com`);
  await page.getByRole("combobox", { name: "Country code" }).click();
  await page.getByRole("option", { name: /United Kingdom/ }).click();
  await page.getByLabel("Phone or WhatsApp").fill("07700 900123");
  await page.locator("#q-company").fill("E2E Hospitality");
  await page.getByLabel("Expected number of employees").fill("120");
  await expect(page.getByText(/Estimate at list price/)).toBeVisible();
  await page.getByText(/DreamPulse may contact me/).click();
  await expect(page.getByRole("checkbox", { name: /may contact me/ })).toBeChecked();
  await send.click();
  await expect(page.getByRole("heading", { name: "Request received" })).toBeVisible();
});
