const { app, powerMonitor, BrowserWindow } = require("electron");
const {
  IDLE_WARN_SECONDS,
  IDLE_AUTO_BREAK_SECONDS,
  IDLE_ACTIVE_THRESHOLD_SECONDS,
  HEARTBEAT_MIN_MS,
  HEARTBEAT_MAX_MS,
} = require("./constants");
const { getClientId } = require("./persistence");
const { createPulseSync } = require("./pulse-sync");
const { createScreenshotService } = require("./screenshot");

const MODES = {
  WORKING: "working",
  MANUAL_BREAK: "manual_break",
  AUTO_BREAK: "auto_break",
  CLOCKED_OUT: "clocked_out",
};

function formatDuration(totalSeconds) {
  const elapsed = Math.max(0, Math.floor(totalSeconds));
  const hh = String(Math.floor(elapsed / 3600)).padStart(2, "0");
  const mm = String(Math.floor((elapsed % 3600) / 60)).padStart(2, "0");
  const ss = String(elapsed % 60).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

function formatShort(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

function createTracker(options = {}) {
  const userDataPath = app.getPath("userData");
  const clientId = getClientId(userDataPath);
  const getAccessToken = options.getAccessToken;
  const getUser = options.getUser;

  const state = {
    mode: MODES.WORKING,
    project: "Guest messaging",
    privacyPause: false,
    policyScreenshots: true,
    workedTodayMs: 0,
    workingSince: null,
    idleWarnSent: false,
    lastStatusLine: "",
    breaksMs: 0,
    breakStartedAt: null,
    started: false,
  };

  let heartbeatTimer = null;
  let idlePollTimer = null;
  let broadcastTimer = null;
  let flushTimer = null;

  const pulseSync = createPulseSync({
    userDataPath,
    clientId,
    getAccessToken,
    onQueueChange: () => broadcast(),
  });

  const screenshots = createScreenshotService({
    userDataPath,
    shouldCapture: () =>
      state.policyScreenshots &&
      !state.privacyPause &&
      state.mode === MODES.WORKING,
    onCaptured: ({ filePath, at }) => {
      void pulseSync.send({
        type: "event",
        event: "screenshot",
        status: state.mode,
        project: state.project,
        screenshotPath: filePath,
        screenshotAt: new Date(at).toISOString(),
        upload: "pending_stub",
      });
      broadcast();
    },
  });

  function workedSecondsNow() {
    let ms = state.workedTodayMs;
    if (state.mode === MODES.WORKING && state.workingSince) {
      ms += Date.now() - state.workingSince;
    }
    return Math.floor(ms / 1000);
  }

  function commitWorkingSpan() {
    if (state.mode === MODES.WORKING && state.workingSince) {
      state.workedTodayMs += Date.now() - state.workingSince;
      state.workingSince = null;
    }
  }

  function startWorkingSpan() {
    state.workingSince = Date.now();
  }

  function systemIdleSeconds() {
    try {
      return powerMonitor.getSystemIdleTime();
    } catch {
      return 0;
    }
  }

  function idleBarSegments() {
    const idle = systemIdleSeconds();
    const segments = 20;
    const secPerSegment = IDLE_AUTO_BREAK_SECONDS / segments;
    const warnStartSegment = Math.floor((IDLE_WARN_SECONDS / IDLE_AUTO_BREAK_SECONDS) * segments);
    return Array.from({ length: segments }, (_, i) => {
      if (idle <= i * secPerSegment) return "off";
      if (i >= warnStartSegment) return "warn";
      return "on";
    });
  }

  function breaksSecondsNow() {
    let ms = state.breaksMs;
    if (
      (state.mode === MODES.MANUAL_BREAK || state.mode === MODES.AUTO_BREAK) &&
      state.breakStartedAt
    ) {
      ms += Date.now() - state.breakStartedAt;
    }
    return Math.floor(ms / 1000);
  }

  function formatHm(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return `${h}h ${String(m).padStart(2, "0")}m`;
  }

  function buildSnapshot() {
    const idleSec = systemIdleSeconds();
    const online = pulseSync.isOnline();
    const queueLen = pulseSync.getQueueLength();
    const lastSync = pulseSync.getLastSyncAt();
    const captureOn =
      state.policyScreenshots && !state.privacyPause && state.mode === MODES.WORKING;
    const worked = workedSecondsNow();
    const goal = 7.5 * 3600;
    const logged = Math.floor(worked * 0.86);
    const unlogged = Math.max(0, worked - logged);
    const left = Math.max(0, goal - worked);
    const user = getUser?.() ?? null;

    return {
      status: state.mode,
      project: state.project,
      timer: formatDuration(worked),
      timerSeconds: worked,
      idleSeconds: idleSec,
      idleLastInput: formatShort(idleSec),
      idleWarnAt: formatShort(IDLE_WARN_SECONDS),
      idleBreakAt: formatShort(IDLE_AUTO_BREAK_SECONDS),
      idleBar: idleBarSegments(),
      idleWarning: idleSec >= IDLE_WARN_SECONDS && state.mode === MODES.WORKING,
      privacyPause: state.privacyPause,
      policyScreenshots: state.policyScreenshots,
      metrics: {
        goal: formatHm(goal),
        logged: formatHm(logged),
        unlogged: formatHm(unlogged),
        breaks: formatHm(breaksSecondsNow()),
        left: formatHm(left),
      },
      user,
      sync: {
        online,
        queueLength: queueLen,
        lastSyncAgoSec: lastSync ? Math.floor((Date.now() - lastSync) / 1000) : null,
        lastError: pulseSync.getLastSyncError(),
        endpoint: pulseSync.pulseEndpoint(),
      },
      capture: {
        enabled: captureOn,
        nextInSec: Math.ceil(screenshots.getNextCaptureInMs() / 1000),
        lastPath: screenshots.getLastPath(),
      },
      statusMessage: state.lastStatusLine,
      clientId,
      version: app.getVersion?.() || "1.0.0",
      started: state.started,
    };
  }

  function broadcast() {
    const snapshot = buildSnapshot();
    for (const win of BrowserWindow.getAllWindows()) {
      win.webContents.send("tracker:update", snapshot);
    }
    return snapshot;
  }

  async function emitEvent(event, extra = {}) {
    const body = {
      type: "event",
      event,
      status: state.mode,
      project: state.project,
      timerSeconds: workedSecondsNow(),
      idleSeconds: systemIdleSeconds(),
      ...extra,
    };
    await pulseSync.send(body);
    broadcast();
  }

  async function sendHeartbeat() {
    await pulseSync.send({
      type: "heartbeat",
      status: state.mode,
      project: state.project,
      timerSeconds: workedSecondsNow(),
      idleSeconds: systemIdleSeconds(),
      privacyPause: state.privacyPause,
      captureEnabled: state.policyScreenshots && !state.privacyPause,
    });
    broadcast();
  }

  function scheduleHeartbeat() {
    if (heartbeatTimer) clearTimeout(heartbeatTimer);
    const delay =
      HEARTBEAT_MIN_MS +
      Math.floor(Math.random() * (HEARTBEAT_MAX_MS - HEARTBEAT_MIN_MS + 1));
    heartbeatTimer = setTimeout(() => {
      void sendHeartbeat().finally(() => scheduleHeartbeat());
    }, delay);
  }

  function enterAutoBreak() {
    if (state.mode !== MODES.WORKING) return;
    commitWorkingSpan();
    state.breakStartedAt = Date.now();
    state.mode = MODES.AUTO_BREAK;
    state.lastStatusLine = `Auto-break started after ${formatShort(IDLE_AUTO_BREAK_SECONDS)} idle`;
    void emitEvent("auto_break");
  }

  function resumeFromAutoBreak() {
    if (state.mode !== MODES.AUTO_BREAK) return;
    if (state.breakStartedAt) {
      state.breaksMs += Date.now() - state.breakStartedAt;
      state.breakStartedAt = null;
    }
    state.mode = MODES.WORKING;
    startWorkingSpan();
    const at = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    state.lastStatusLine = `Auto-resumed ${at} after idle break`;
    state.idleWarnSent = false;
    void emitEvent("auto_resume");
  }

  function tickIdle() {
    const idle = systemIdleSeconds();

    if (state.mode === MODES.WORKING) {
      if (idle >= IDLE_WARN_SECONDS && !state.idleWarnSent) {
        state.idleWarnSent = true;
        void emitEvent("idle_warning", { idleSeconds: idle });
      }
      if (idle >= IDLE_AUTO_BREAK_SECONDS) {
        enterAutoBreak();
      }
    } else if (state.mode === MODES.AUTO_BREAK && idle < IDLE_ACTIVE_THRESHOLD_SECONDS) {
      resumeFromAutoBreak();
    }

    if (idle < IDLE_WARN_SECONDS / 2) {
      state.idleWarnSent = false;
    }
  }

  function applyAction(payload) {
    const action = payload?.action;
    if (typeof payload?.project === "string" && payload.project.trim()) {
      state.project = payload.project.trim();
    }

    if (action === "pause" || action === "break") {
      commitWorkingSpan();
      if (state.mode === MODES.WORKING) {
        state.breakStartedAt = Date.now();
      }
      state.mode = MODES.MANUAL_BREAK;
      state.lastStatusLine = "Manual break";
    } else if (action === "resume") {
      if (state.mode !== MODES.CLOCKED_OUT) {
        if (state.breakStartedAt) {
          state.breaksMs += Date.now() - state.breakStartedAt;
          state.breakStartedAt = null;
        }
        state.mode = MODES.WORKING;
        startWorkingSpan();
        state.idleWarnSent = false;
        state.lastStatusLine = "Tracking started";
      }
    } else if (action === "clock_out") {
      commitWorkingSpan();
      if (state.breakStartedAt) {
        state.breaksMs += Date.now() - state.breakStartedAt;
        state.breakStartedAt = null;
      }
      state.mode = MODES.CLOCKED_OUT;
      state.lastStatusLine = "Clocked out";
      void emitEvent("clock_out");
    } else if (action === "privacy_pause") {
      state.privacyPause = Boolean(payload?.enabled);
      state.lastStatusLine = state.privacyPause
        ? "Privacy pause — screenshots skipped"
        : "Privacy pause off";
    }

    void emitEvent("action", { action: action || "project_change" });
    return buildSnapshot();
  }

  async function emitClockIn() {
    state.mode = MODES.WORKING;
    if (!state.workingSince) startWorkingSpan();
    state.lastStatusLine = "Clocked in — tracking started";
    await emitEvent("clock_in");
    return buildSnapshot();
  }

  function start() {
    if (state.started) return buildSnapshot();
    state.started = true;
    startWorkingSpan();
    screenshots.start();
    scheduleHeartbeat();
    idlePollTimer = setInterval(tickIdle, 1000);
    broadcastTimer = setInterval(() => broadcast(), 1000);

    const tryFlush = () => void pulseSync.flushQueue();
    tryFlush();
    flushTimer = setInterval(tryFlush, 15000);

    if (typeof powerMonitor.on === "function") {
      powerMonitor.on("unlock-screen", tryFlush);
    }

    return buildSnapshot();
  }

  function stop() {
    if (heartbeatTimer) clearTimeout(heartbeatTimer);
    if (idlePollTimer) clearInterval(idlePollTimer);
    if (broadcastTimer) clearInterval(broadcastTimer);
    if (flushTimer) clearInterval(flushTimer);
    screenshots.stop();
    state.started = false;
  }

  return {
    start,
    stop,
    sample: () => buildSnapshot(),
    act: applyAction,
    flush: () => pulseSync.flushQueue(),
    emitClockIn,
  };
}

module.exports = { createTracker, MODES };