import { describe, expect, it } from "vitest";
import { COUNTRIES, countryName, toE164 } from "./countries";

describe("toE164", () => {
  it("adds the country code and drops a trunk zero", () => {
    expect(toE164("PK", "0300 1234567")).toBe("+923001234567");
    expect(toE164("GB", "07700 900123")).toBe("+447700900123");
    expect(toE164("US", "(415) 555-0100")).toBe("+14155550100");
  });
  it("keeps numbers already in international form", () => {
    expect(toE164("US", "+44 7700 900123")).toBe("+447700900123");
  });
  it("rejects implausible numbers", () => {
    expect(toE164("US", "123")).toBeNull();
    expect(toE164("ZZ", "4155550100")).toBeNull();
    expect(toE164("US", "abc")).toBeNull();
  });
  it("has unique codes and readable names", () => {
    expect(new Set(COUNTRIES.map((c) => c.code)).size).toBe(COUNTRIES.length);
    expect(countryName("PK")).toBe("Pakistan");
  });
});
