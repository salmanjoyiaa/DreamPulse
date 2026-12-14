import { existsSync, statSync } from "node:fs";
import { expect, test as setup } from "@playwright/test";
import { PASSWORD, USERS, stateFile, type RoleKey } from "./env";

const HOME: Record<RoleKey, RegExp> = { super: /\/platform/, admin: /\/app/, employee: /\/me/ };
const FRESH_MS = 50 * 60_000;

for (const role of Object.keys(USERS) as RoleKey[]) {
  setup(`sign in as ${role}`, async ({ page, browser }) => {
    const file = stateFile(role);
    // Reuse a recent session when it still works: sign-in is rate limited per address.
    if (existsSync(file) && Date.now() - statSync(file).mtimeMs < FRESH_MS) {
      const ctx = await browser.newContext({ storageState: file });
      const p = await ctx.newPage();
      await p.goto("/account");
      const ok = !p.url().includes("/login");
      await ctx.close();
      if (ok) return;
    }
    await page.goto("/login");
    await page.fill("#identifier", USERS[role]);
    await page.fill("#password", PASSWORD);
    await page.click("button[type=submit]");
    await expect(page).toHaveURL(HOME[role], { timeout: 30_000 });
    await page.context().storageState({ path: file });
  });
}
