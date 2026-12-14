import { expect, test } from "@playwright/test";

// Visual regression for static marketing pages. Baselines are platform-specific: create them in CI
// (Linux) with `pnpm --filter @dreampulse/e2e test:visual --update-snapshots`.
for (const p of ["/pricing", "/what-we-collect", "/security"]) {
  test(`visual ${p}`, async ({ page }) => {
    await page.goto(p, { waitUntil: "networkidle" });
    await page.addStyleTag({
      content:
        "nextjs-portal{display:none!important} *{animation:none!important;transition:none!important}",
    });
    await expect(page).toHaveScreenshot(
      `${p.slice(1).replace(/\//g, "_")}.png`,
      { fullPage: true },
    );
  });
}
