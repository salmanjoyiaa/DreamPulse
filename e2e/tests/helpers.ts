import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, type TestInfo } from "@playwright/test";

/** Fails on serious or critical WCAG 2.1 A/AA violations. */
export async function expectAccessible(page: Page, info: TestInfo) {
  const r = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .exclude("nextjs-portal")
    .analyze();
  const bad = r.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  if (bad.length)
    await info.attach("axe", {
      body: JSON.stringify(bad, null, 2),
      contentType: "application/json",
    });
  expect(bad.map((v) => `${v.id}: ${v.nodes.length} × ${v.help}`)).toEqual([]);
}

/** Collects uncaught page errors so a test can assert the page ran cleanly. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

/** Visits each path and checks it rendered without a server error or a crash. */
export async function visitAll(
  page: Page,
  paths: string[],
  heading?: (p: string) => RegExp | undefined,
) {
  const errors = watchErrors(page);
  for (const p of paths) {
    const res = await page.goto(p, { waitUntil: "domcontentloaded" });
    expect(res?.status(), p).toBeLessThan(400);
    await expect(page.locator("h1").first(), p).toBeVisible();
    const h = heading?.(p);
    if (h) await expect(page.locator("h1").first()).toHaveText(h);
    await expect(
      page.getByText(/Application error|Unhandled Runtime Error/),
      p,
    ).toHaveCount(0);
  }
  expect(errors).toEqual([]);
}
