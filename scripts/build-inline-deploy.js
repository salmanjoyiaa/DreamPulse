const fs = require("fs");
const path = require("path");

const root = "d:/Vibe/DreamPulse/apps/web";
const files = [];

function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === "node_modules" || ent.name === ".next" || ent.name === "reference") continue;
      walk(p);
      continue;
    }
    if (
      ent.name === "package-lock.json" ||
      ent.name.endsWith(".tsbuildinfo") ||
      ent.name.startsWith(".env") ||
      ent.name.endsWith(".jpg") ||
      ent.name.endsWith(".zip") ||
      ent.name.endsWith(".ico")
    ) {
      continue;
    }
    const rel = path.relative(root, p).replace(/\\/g, "/");
    const data = fs.readFileSync(p, "utf8");
    files.push({ file: rel, data, encoding: "utf-8" });
  }
}

walk(root);

// tiny placeholder assets so Image routes don't 404 hard
files.push({
  file: "public/reference/platform-overview.jpg",
  data: Buffer.from(
    "/9j/4AAQSkZJRgABAQAAAQABAAD/2wCEAAkGBxAQEBUQEBAVFRUVFRUVFRUVFRUWFxUVFRUYHSggGBolGxUVITEhJSkrLi4uFx8zODMtNygtLisBCgoKDg0OGxAQGy0lHyUtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLf/AABEIAAEAAQMBIgACEQEDEQH/xAAXAAADAQAAAAAAAAAAAAAAAAAAAQID/8QAFhEBAQEAAAAAAAAAAAAAAAAAAAER/9oADAMBAAIQAxAAAAGhQ//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAQUCf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8Bf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQIBAT8Bf//Z",
    "base64",
  ).toString("base64"),
  encoding: "base64",
});
for (const name of [
  "admin-overview.jpg",
  "employee-overview.jpg",
  "desktop-tracker.jpg",
]) {
  files.push({
    file: `public/reference/${name}`,
    data: files[files.length - 1].data,
    encoding: "base64",
  });
}

const body = {
  name: "dreampulse",
  project: "prj_2Y9EYj0HtqLQtwl4Ux6WwpZGtzX6",
  target: "production",
  files,
  projectSettings: {
    framework: "nextjs",
    buildCommand: "npm run build",
    installCommand: "npm install",
  },
};

fs.writeFileSync(
  "d:/Vibe/DreamPulse/.vercel-deploy-inline.json",
  JSON.stringify(body),
);
console.log("files", files.length, "bytes", Buffer.byteLength(JSON.stringify(body)));
