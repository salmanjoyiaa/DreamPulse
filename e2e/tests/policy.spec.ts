import { expect, test } from "@playwright/test";
import { stateFile } from "./env";

test.use({ storageState: stateFile("admin") });

test("the capture interval offers only what the database accepts, and saving applies at once", async ({ page }) => {
  await page.goto("/app/policies");
  const shots = page.getByRole("switch", { name: /Take screenshots/ });
  if ((await shots.getAttribute("aria-checked")) !== "true") await shots.click();
  const every = page.getByLabel("One capture every");
  const current = (await every.innerText()).trim();
  await every.click();
  await expect(page.getByRole("option")).toHaveText(["5 min", "10 min", "15 min"]);
  await page.getByRole("option", { name: current === "15 min" ? "10 min" : "15 min" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(/^Saved/)).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("One capture every")).toHaveText(current === "15 min" ? "10 min" : "15 min");
});
