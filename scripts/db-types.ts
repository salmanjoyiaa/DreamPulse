/** Regenerates packages/db/src/database.types.ts from the local Supabase stack. */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = execFileSync("pnpm", ["exec", "supabase", "gen", "types", "typescript", "--local", "--schema", "dreampulse"], {
  cwd: root,
  encoding: "utf8",
  shell: process.platform === "win32",
});
writeFileSync(path.join(root, "packages/db/src/database.types.ts"), out);
console.log("Wrote packages/db/src/database.types.ts");
