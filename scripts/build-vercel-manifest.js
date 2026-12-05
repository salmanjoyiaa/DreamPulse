const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const root = "d:/Vibe/DreamPulse/apps/web";
const out = [];

function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === "node_modules" || ent.name === ".next") continue;
      walk(p);
      continue;
    }
    if (
      ent.name === "package-lock.json" ||
      ent.name.endsWith(".tsbuildinfo") ||
      ent.name.startsWith(".env")
    ) {
      continue;
    }
    const rel = path.relative(root, p).replace(/\\/g, "/");
    const buf = fs.readFileSync(p);
    const sha = crypto.createHash("sha1").update(buf).digest("hex");
    out.push({ file: rel, sha, size: buf.length, abs: p });
  }
}

walk(root);
fs.writeFileSync(
  "d:/Vibe/DreamPulse/.vercel-file-manifest.json",
  JSON.stringify(out, null, 2),
);
console.log(
  "count",
  out.length,
  "totalKB",
  Math.round(out.reduce((a, b) => a + b.size, 0) / 1024),
);
