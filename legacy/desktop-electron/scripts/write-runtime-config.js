const fs = require("fs");
const path = require("path");

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const text = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    if (!line || line.trim().startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i <= 0) continue;
    out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return out;
}

const rootEnv = parseEnvFile(path.join(__dirname, "..", "..", "..", ".env.local"));
const webEnv = parseEnvFile(
  path.join(__dirname, "..", "..", "web", ".env.local"),
);
const desktopEnv = parseEnvFile(path.join(__dirname, "..", ".env"));
const merged = { ...rootEnv, ...webEnv, ...desktopEnv };

const apiBase =
  merged.NEXT_PUBLIC_API_URL ||
  merged.DREAMPULSE_API_URL ||
  merged.NEXT_PUBLIC_APP_URL ||
  "http://localhost:3000";

const config = {
  NEXT_PUBLIC_SUPABASE_URL: merged.NEXT_PUBLIC_SUPABASE_URL || "",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: merged.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
  NEXT_PUBLIC_API_URL: String(apiBase).replace(/\/$/, ""),
  DREAMPULSE_ORG_ID:
    merged.DREAMPULSE_ORG_ID || "11111111-1111-1111-1111-111111111111",
};

const outPath = path.join(__dirname, "..", "lib", "runtime-config.json");
fs.writeFileSync(outPath, JSON.stringify(config, null, 2));
console.log("Wrote", outPath, {
  hasUrl: Boolean(config.NEXT_PUBLIC_SUPABASE_URL),
  hasAnon: Boolean(config.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  api: config.NEXT_PUBLIC_API_URL,
});
