import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { config } from "dotenv";

/** Reads the web app's env files (never printed). CI passes values as environment variables instead. */
export function loadEnv() {
  for (const f of [
    ".env.test.local",
    ".env.development.local",
    ".env.local",
    ".env",
  ]) {
    const p = resolve(import.meta.dirname, "../../apps/web", f);
    if (existsSync(p)) config({ path: p, quiet: true });
  }
}

export const PASSWORD =
  process.env.E2E_PASSWORD ??
  process.env.SEED_PASSWORD ??
  "DreamPulse-demo-2026";
export const USERS = {
  super: "reza.malik@dreamstays.example",
  admin: "aisha.khan@dreamstays.example",
  employee: "daniel.reyes@dreamstays.example",
} as const;
export type RoleKey = keyof typeof USERS;
export const stateFile = (r: RoleKey) =>
  resolve(import.meta.dirname, `../.auth/${r}.json`);
