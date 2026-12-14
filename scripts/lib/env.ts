import { config } from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseServerEnv, type ServerEnv } from "@dreampulse/config/env";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

/** Loads .env.local then .env from the repo root (first wins) and validates them. */
export function loadEnv(): ServerEnv {
  config({ path: path.join(ROOT, ".env.local"), quiet: true });
  config({ path: path.join(ROOT, ".env"), quiet: true });
  return parseServerEnv(process.env);
}
