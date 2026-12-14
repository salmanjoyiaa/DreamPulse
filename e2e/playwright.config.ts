import { defineConfig, devices } from "@playwright/test";
import { loadEnv } from "./tests/env";

loadEnv();
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const external = !!process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  expect: { timeout: 10_000, toHaveScreenshot: { maxDiffPixelRatio: 0.02 } },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: { baseURL, trace: "retain-on-failure", screenshot: "only-on-failure", viewport: { width: 1440, height: 900 } },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    { name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } }, dependencies: ["setup"], testIgnore: /visual\.spec\.ts/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /marketing\.spec\.ts/ },
    { name: "visual", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } }, testMatch: /visual\.spec\.ts/ },
  ],
  webServer: external
    ? undefined
    : { command: "pnpm --filter @dreampulse/web start", url: baseURL, reuseExistingServer: true, timeout: 120_000, cwd: ".." },
});
