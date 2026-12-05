const fs = require("fs");
const path = require("path");
const src = path.join(__dirname, "..", "dist", "DreamPulse-Setup-1.0.0.exe");
const destDir = path.join(__dirname, "..", "..", "web", "public", "desktop");
const dest = path.join(destDir, "DreamPulse-Setup.exe");
fs.mkdirSync(destDir, { recursive: true });
if (!fs.existsSync(src)) {
  console.error("Missing", src);
  process.exit(1);
}
fs.copyFileSync(src, dest);
console.log("Copied installer to", dest, "(" + fs.statSync(dest).size + " bytes)");
