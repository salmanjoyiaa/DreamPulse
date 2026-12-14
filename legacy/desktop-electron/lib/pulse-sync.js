const { net } = require("electron");
const { loadQueue, saveQueue } = require("./persistence");
const { config } = require("./config");

function resolveApiBase() {
  return String(config.apiBase || "http://localhost:3000").replace(/\/$/, "");
}

function pulseEndpoint() {
  return `${resolveApiBase()}/api/pulse`;
}

function createPulseSync({ userDataPath, clientId, getAccessToken, onQueueChange }) {
  let queue = loadQueue(userDataPath);
  let flushing = false;
  let lastSyncAt = null;
  let lastSyncError = null;

  function notifyQueue() {
    onQueueChange?.(queue.items.length, lastSyncAt, lastSyncError);
  }

  function isOnline() {
    try {
      return net.isOnline();
    } catch {
      return true;
    }
  }

  async function authHeaders() {
    const headers = { "Content-Type": "application/json" };
    try {
      const token = await getAccessToken?.();
      if (token) headers.Authorization = `Bearer ${token}`;
    } catch {
      /* ignore */
    }
    return headers;
  }

  async function postPayload(body) {
    const endpoint = pulseEndpoint();
    const res = await fetch(endpoint, {
      method: "POST",
      headers: await authHeaders(),
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(
        `pulse_post_${res.status}${text ? `: ${text.slice(0, 120)}` : ""}`,
      );
    }
    return res.json().catch(() => ({}));
  }

  async function deliver(body) {
    if (!isOnline()) {
      throw new Error("offline");
    }
    return postPayload(body);
  }

  function enqueue(body) {
    queue.items.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      body,
      createdAt: new Date().toISOString(),
    });
    saveQueue(userDataPath, queue);
    notifyQueue();
  }

  async function flushQueue() {
    if (flushing || queue.items.length === 0) return;
    if (!isOnline()) return;
    flushing = true;
    try {
      while (queue.items.length > 0) {
        const item = queue.items[0];
        await postPayload(item.body);
        queue.items.shift();
        saveQueue(userDataPath, queue);
      }
      lastSyncAt = Date.now();
      lastSyncError = null;
    } catch (err) {
      lastSyncError = err instanceof Error ? err.message : String(err);
    } finally {
      flushing = false;
      notifyQueue();
    }
  }

  async function send(body) {
    const payload = {
      ...body,
      clientId,
      orgId: config.orgId,
      source: "dreampulse-desktop",
      at: new Date().toISOString(),
    };
    try {
      await deliver(payload);
      lastSyncAt = Date.now();
      lastSyncError = null;
      notifyQueue();
      void flushQueue();
      return { ok: true, queued: false };
    } catch {
      enqueue(payload);
      return { ok: false, queued: true };
    }
  }

  return {
    send,
    flushQueue,
    isOnline,
    pulseEndpoint,
    getQueueLength: () => queue.items.length,
    getLastSyncAt: () => lastSyncAt,
    getLastSyncError: () => lastSyncError,
  };
}

module.exports = { createPulseSync, resolveApiBase, pulseEndpoint };
