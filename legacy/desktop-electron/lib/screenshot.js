const fs = require("fs");
const path = require("path");
const { desktopCapturer } = require("electron");
const { ensureDir } = require("./persistence");
const { SCREENSHOT_INTERVAL_MS } = require("./constants");

function createScreenshotService({
  userDataPath,
  shouldCapture,
  onCaptured,
  getAccessToken,
  getApiBase,
}) {
  let timer = null;
  let lastCaptureAt = null;
  let lastPath = null;

  function screenshotsDir() {
    return path.join(userDataPath, "screenshots");
  }

  async function uploadCapture(filePath) {
    try {
      const token = await getAccessToken?.();
      if (!token) return;
      const base = String(getApiBase?.() || "http://localhost:3000").replace(/\/$/, "");
      const buf = fs.readFileSync(filePath);
      const blob = new Blob([buf], { type: "image/png" });
      const form = new FormData();
      form.append("file", blob, path.basename(filePath));
      await fetch(`${base}/api/screenshots`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
    } catch {
      /* queue/retry via pulse event remains available */
    }
  }

  async function captureOnce() {
    if (!shouldCapture()) return null;
    const sources = await desktopCapturer.getSources({
      types: ["screen"],
      thumbnailSize: { width: 1280, height: 720 },
    });
    const source = sources.find((s) => s.display_id === "0:0") || sources[0];
    if (!source?.thumbnail) return null;

    const dir = screenshotsDir();
    ensureDir(dir);
    const filePath = path.join(dir, `capture-${Date.now()}.png`);
    fs.writeFileSync(filePath, source.thumbnail.toPNG());
    lastCaptureAt = Date.now();
    lastPath = filePath;
    void uploadCapture(filePath);
    onCaptured?.({ filePath, at: lastCaptureAt });
    return filePath;
  }

  function schedule() {
    clearInterval(timer);
    timer = setInterval(() => {
      void captureOnce();
    }, SCREENSHOT_INTERVAL_MS);
  }

  function start() {
    schedule();
    void captureOnce();
  }

  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
  }

  function getNextCaptureInMs() {
    if (!lastCaptureAt) return SCREENSHOT_INTERVAL_MS;
    return Math.max(0, SCREENSHOT_INTERVAL_MS - (Date.now() - lastCaptureAt));
  }

  return {
    start,
    stop,
    captureOnce,
    getLastCaptureAt: () => lastCaptureAt,
    getLastPath: () => lastPath,
    getNextCaptureInMs,
  };
}

module.exports = { createScreenshotService };