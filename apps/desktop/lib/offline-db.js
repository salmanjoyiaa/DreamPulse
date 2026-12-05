/**
 * Offline event queue (SQLite-shaped API).
 * Persists idempotent events for sync when connectivity returns.
 * Replace storage backend with better-sqlite3 when native builds are available in CI.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

function createOfflineDb(userDataPath) {
  const file = path.join(userDataPath, "offline-queue.json");

  function read() {
    try {
      return JSON.parse(fs.readFileSync(file, "utf8"));
    } catch {
      return { events: [] };
    }
  }

  function write(data) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
  }

  function enqueue(event) {
    const data = read();
    const row = {
      id: event.id || crypto.randomUUID(),
      type: event.type,
      payload: event.payload || event,
      createdAt: event.createdAt || new Date().toISOString(),
      syncedAt: null,
    };
    if (data.events.some((e) => e.id === row.id)) return row.id;
    data.events.push(row);
    write(data);
    return row.id;
  }

  function pending() {
    return read().events.filter((e) => !e.syncedAt);
  }

  function markSynced(ids) {
    const data = read();
    const set = new Set(ids);
    for (const e of data.events) {
      if (set.has(e.id)) e.syncedAt = new Date().toISOString();
    }
    write(data);
  }

  return { enqueue, pending, markSynced, path: file };
}

module.exports = { createOfflineDb };
