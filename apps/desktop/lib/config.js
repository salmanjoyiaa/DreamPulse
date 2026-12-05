const fs = require("fs");
const path = require("path");

function loadRuntimeConfig() {
  const candidates = [
    path.join(__dirname, "runtime-config.json"),
    path.join(process.resourcesPath || "", "runtime-config.json"),
    path.join(__dirname, "..", "runtime-config.json"),
  ];
  for (const file of candidates) {
    try {
      if (fs.existsSync(file)) {
        return JSON.parse(fs.readFileSync(file, "utf8"));
      }
    } catch {
      /* continue */
    }
  }
  return {};
}

const fileConfig = loadRuntimeConfig();

function env(name, fallback = "") {
  if (process.env[name]) return process.env[name];
  if (fileConfig[name]) return fileConfig[name];
  return fallback;
}

const config = {
  supabaseUrl: env("NEXT_PUBLIC_SUPABASE_URL", ""),
  supabaseAnonKey: env("NEXT_PUBLIC_SUPABASE_ANON_KEY", ""),
  apiBase: env(
    "NEXT_PUBLIC_API_URL",
    env("DREAMPULSE_API_URL", "http://localhost:3000"),
  ).replace(/\/$/, ""),
  orgId: env(
    "DREAMPULSE_ORG_ID",
    "11111111-1111-1111-1111-111111111111",
  ),
};

module.exports = { config, loadRuntimeConfig };
