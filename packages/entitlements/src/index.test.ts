import { describe, expect, it } from "vitest";
import { assertFeature, hasFeature } from "./index";

describe("entitlements", () => {
  it("basic excludes screenshots", () => {
    expect(hasFeature("basic", "screenshots")).toBe(false);
    expect(hasFeature("pro", "screenshots")).toBe(true);
  });

  it("enterprise includes audit", () => {
    expect(hasFeature("enterprise", "advanced_audit")).toBe(true);
  });

  it("assertFeature throws when missing", () => {
    expect(() => assertFeature("basic", "projects")).toThrow(/does not include/);
  });
});
