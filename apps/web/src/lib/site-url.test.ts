import { describe, expect, it } from "vitest";
import { resolveSiteUrl } from "./site-url";

const prod = { VERCEL_ENV: "production", VERCEL_URL: "app-abc123.vercel.app", VERCEL_PROJECT_PRODUCTION_URL: "app.vercel.app" };

describe("resolveSiteUrl", () => {
  it("prefers an explicit address", () => expect(resolveSiteUrl({ ...prod, NEXT_PUBLIC_SITE_URL: "https://time.example/" })).toBe("https://time.example"));
  it("ignores a localhost value left on Vercel", () => expect(resolveSiteUrl({ ...prod, NEXT_PUBLIC_SITE_URL: "http://localhost:3000" })).toBe("https://app.vercel.app"));
  it("uses the production domain over an outdated legacy value", () => expect(resolveSiteUrl({ ...prod, NEXT_PUBLIC_APP_URL: "https://old.vercel.app" })).toBe("https://app.vercel.app"));
  it("uses the preview's own address on previews", () => expect(resolveSiteUrl({ ...prod, VERCEL_ENV: "preview" })).toBe("https://app-abc123.vercel.app"));
  it("falls back to localhost in development", () => expect(resolveSiteUrl({})).toBe("http://localhost:3000"));
});
