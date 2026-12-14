import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";

const host = (p: string) => new URL(p, "http://app.test").host;

describe("safeNext", () => {
  it.each(["//evil.example", "/\t/evil.example", "/\n/evil.example", "/\r/evil.example", "/\\evil.example", "/\\/evil.example", "https://evil.example", "javascript:alert(1)", " /me", "me", "/\u0000x", ""])(
    "never leaves the site for %j",
    (input) => {
      const out = safeNext(input, "/fallback");
      expect(host(out)).toBe("app.test");
    },
  );
  it("keeps same-site paths, queries and hashes", () => {
    expect(safeNext("/app/people?status=active#x")).toBe("/app/people?status=active#x");
    expect(host(safeNext("/%2F%2Fevil.example"))).toBe("app.test");
  });
});
