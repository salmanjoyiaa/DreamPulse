const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function readJson(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

function writeJson(filePath, data) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
}

function getClientId(userDataPath) {
  const filePath = path.join(userDataPath, "client.json");
  const existing = readJson(filePath, null);
  if (existing?.clientId) return existing.clientId;
  const clientId = `desktop-${crypto.randomUUID()}`;
  writeJson(filePath, { clientId, createdAt: new Date().toISOString() });
  return clientId;
}

function loadQueue(userDataPath) {
  const filePath = path.join(userDataPath, "offline-queue.json");
  const data = readJson(filePath, { items: [] });
  if (!Array.isArray(data.items)) return { items: [] };
  return data;
}

function saveQueue(userDataPath, queue) {
  const filePath = path.join(userDataPath, "offline-queue.json");
  writeJson(filePath, queue);
}

module.exports = {
  ensureDir,
  readJson,
  writeJson,
  getClientId,
  loadQueue,
  saveQueue,
};