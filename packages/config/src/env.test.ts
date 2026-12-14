import { describe, expect, it } from "vitest";
import { EnvError, parseServerEnv, seedingAllowed } from "./env";

const good = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "a".repeat(40),
  SUPABASE_SERVICE_ROLE_KEY: "b".repeat(40),
};

describe("env", () => {
  it("parses a minimal valid env with defaults", () => {
    const env = parseServerEnv(good);
    expect(env.APP_ENV).toBe("development");
    expect(env.ALLOW_SEED).toBe(false);
    expect(env.NEXT_PUBLIC_SITE_URL).toBe("http://localhost:3000");
  });

  it("lists every problem in one readable error", () => {
    try {
      parseServerEnv({ NEXT_PUBLIC_SUPABASE_URL: "not a url" });
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(EnvError);
      const message = (e as Error).message;
      expect(message).toContain("NEXT_PUBLIC_SUPABASE_URL");
      expect(message).toContain("NEXT_PUBLIC_SUPABASE_ANON_KEY");
      expect(message).toContain("SUPABASE_SERVICE_ROLE_KEY");
      expect(message).toContain(".env.example");
    }
  });

  it("refuses seeding in production unless ALLOW_SEED=true", () => {
    expect(seedingAllowed({ APP_ENV: "production", ALLOW_SEED: false })).toBe(false);
    expect(seedingAllowed({ APP_ENV: "production", ALLOW_SEED: true })).toBe(true);
    expect(seedingAllowed({ APP_ENV: "staging", ALLOW_SEED: false })).toBe(true);
  });
});
