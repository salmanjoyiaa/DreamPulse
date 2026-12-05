const fs = require("fs");
const path = require("path");

const manifest = JSON.parse(
  fs.readFileSync("d:/Vibe/DreamPulse/.vercel-file-manifest.json", "utf8"),
);
const dir = "d:/Vibe/DreamPulse/.vercel-uploads";
fs.mkdirSync(dir, { recursive: true });

const meta = [];
for (const item of manifest) {
  const safe = item.sha;
  const b64Path = path.join(dir, `${safe}.b64`);
  const buf = fs.readFileSync(item.abs);
  fs.writeFileSync(b64Path, buf.toString("base64"));
  meta.push({
    file: item.file,
    sha: item.sha,
    size: item.size,
    b64Path,
  });
}

fs.writeFileSync(
  "d:/Vibe/DreamPulse/.vercel-upload-meta.json",
  JSON.stringify(meta, null, 2),
);

const deployBody = {
  name: "dreampulse",
  project: "prj_2Y9EYj0HtqLQtwl4Ux6WwpZGtzX6",
  target: "production",
  files: meta.map(({ file, sha, size }) => ({ file, sha, size })),
  projectSettings: {
    framework: "nextjs",
    buildCommand: "npm run build",
    installCommand: "npm install",
  },
};
fs.writeFileSync(
  "d:/Vibe/DreamPulse/.vercel-deploy-refs.json",
  JSON.stringify(deployBody),
);
console.log("prepared", meta.length);
