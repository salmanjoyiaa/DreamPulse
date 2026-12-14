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
const { sampleForeground } = require("./foreground");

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

function normalizeProject(value) {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || /^unassigned$/i.test(trimmed)) return null;
  return trimmed;
}

function createTracker(options = {}) {
  const userDataPath = app.getPath("userData");
  const clientId = getClientId(userDataPath);
  const getAccessToken = options.getAccessToken;
  const getUser = options.getUser;

  const state = {
    mode: MODES.WORKING,
    project: null,
    privacyPause: false,
    policyScreenshots: false,
    policyAcknowledged: false,
    onboardingComplete: true,
    trackApplications: false,
    trackWebsites: false,
    assignedProjects: [],
    goalSeconds: 7.5 * 3600,
    deviceId: null,
    activityAccum: new Map(),
    workedTodayMs: 0,
    loggedTodayMs: 0,
    unloggedTodayMs: 0,
    workingSince: null,
    workingSpanLogged: false,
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
  let activityTimer = null;

  const pulseSync = createPulseSync({
    userDataPath,
    clientId,
    getAccessToken,
    onQueueChange: () => broadcast(),
  });

  const screenshots = createScreenshotService({
    userDataPath,
    getAccessToken,
    getApiBase: () => {
      try {
        return require("./config").config.apiBase;
      } catch {
        return "http://localhost:3000";
      }
    },
    shouldCapture: () =>
      state.policyScreenshots &&
      state.policyAcknowledged &&
      state.onboardingComplete &&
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
        upload: "uploaded_or_pending",
      });
      broadcast();
    },
  });

  function openWorkingSpan() {
    state.workingSince = Date.now();
    state.workingSpanLogged = Boolean(state.project);
  }

  function commitWorkingSpan() {
    if (state.mode === MODES.WORKING && state.workingSince) {
      const delta = Date.now() - state.workingSince;
      state.workedTodayMs += delta;
      if (state.workingSpanLogged) state.loggedTodayMs += delta;
      else state.unloggedTodayMs += delta;
      state.workingSince = null;
    }
  }

  function startWorkingSpan() {
    openWorkingSpan();
  }

  function workedSecondsNow() {
    let ms = state.workedTodayMs;
    if (state.mode === MODES.WORKING && state.workingSince) {
      ms += Date.now() - state.workingSince;
    }
    return Math.floor(ms / 1000);
  }

  function loggedSecondsNow() {
    let ms = state.loggedTodayMs;
    if (state.mode === MODES.WORKING && state.workingSince && state.workingSpanLogged) {
      ms += Date.now() - state.workingSince;
    }
    return Math.floor(ms / 1000);
  }

  function unloggedSecondsNow() {
    let ms = state.unloggedTodayMs;
    if (state.mode === MODES.WORKING && state.workingSince && !state.workingSpanLogged) {
      ms += Date.now() - state.workingSince;
    }
    return Math.floor(ms / 1000);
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
      state.policyScreenshots &&
      state.policyAcknowledged &&
      state.onboardingComplete &&
      !state.privacyPause &&
      state.mode === MODES.WORKING;
    const worked = workedSecondsNow();
    const goal = state.goalSeconds || 7.5 * 3600;
    const logged = loggedSecondsNow();
    const unlogged = unloggedSecondsNow();
    const left = Math.max(0, goal - worked);
    const user = getUser?.() ?? null;

    return {
      status: state.mode,
      project: state.project,
      projects: state.assignedProjects,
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
      policyAcknowledged: state.policyAcknowledged,
      onboardingComplete: state.onboardingComplete,
      deviceId: state.deviceId,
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
        nextInSec: captureOn ? Math.ceil(screenshots.getNextCaptureInMs() / 1000) : null,
        lastPath: screenshots.getLastPath(),
        blockedReason: !state.onboardingComplete
          ? "Complete onboarding in the web app"
          : !state.policyAcknowledged
            ? "Acknowledge your org policy before capture"
            : !state.policyScreenshots
              ? "Screenshots disabled by policy"
              : null,
      },
      statusMessage: state.lastStatusLine,
      clientId,
      version: app.getVersion?.() || "1.0.0",
      started: state.started,
    };
  }

  async function apiFetch(pathname, init = {}) {
    const token = await getAccessToken?.();
    if (!token) return null;
    let apiBase = "http://localhost:3000";
    try {
      apiBase = require("./config").config.apiBase || apiBase;
    } catch {
      /* ignore */
    }
    const res = await fetch(`${apiBase}${pathname}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...(init.headers || {}),
      },
    });
    if (!res.ok) return null;
    return res.json().catch(() => null);
  }

  async function refreshPolicyAndProjects() {
    const [policy, projectsPayload] = await Promise.all([
      apiFetch("/api/policy"),
      apiFetch("/api/me/projects"),
    ]);
    if (policy) {
      state.policyScreenshots = Boolean(
        policy.policy?.screenshots_enabled ?? policy.policy?.screenshotsEnabled,
      );
      state.trackApplications = Boolean(policy.policy?.track_applications);
      state.trackWebsites = Boolean(policy.policy?.track_websites);
      state.policyAcknowledged = Boolean(policy.acknowledged);
      if (typeof policy.onboardingComplete === "boolean") {
        state.onboardingComplete = policy.onboardingComplete;
      }
    }
    if (projectsPayload) {
      state.assignedProjects = (projectsPayload.projects || []).map((p) => ({
        id: p.id,
        name: p.name,
      }));
      if (projectsPayload.shift?.goalSeconds) {
        state.goalSeconds = Number(projectsPayload.shift.goalSeconds) || state.goalSeconds;
      }
    }
    broadcast();
  }

  async function enrollDevice() {
    const os = require("os");
    const payload = await apiFetch("/api/devices", {
      method: "POST",
      body: JSON.stringify({
        deviceAlias: os.hostname(),
        hostname: os.hostname(),
        osName: process.platform,
        osVersion: os.release(),
        appVersion: app.getVersion?.() || "1.0.0",
      }),
    });
    if (payload?.deviceId) state.deviceId = payload.deviceId;
  }

  function accumulateActivity(sample) {
    if (!sample || state.mode !== MODES.WORKING || state.privacyPause) return;
    if (!state.policyAcknowledged || !state.onboardingComplete) return;
    const add = (bucket) => {
      if (!bucket?.label) return;
      const key = `${bucket.kind}:${bucket.label}`;
      const cur = state.activityAccum.get(key) || {
        kind: bucket.kind,
        label: bucket.label,
        bundleOrHost: bucket.bundleOrHost || null,
        seconds: 0,
      };
      cur.seconds += 5;
      state.activityAccum.set(key, cur);
    };
    if (state.trackApplications && sample.app) add(sample.app);
    if (state.trackWebsites && sample.site) add(sample.site);
  }

  async function flushActivity() {
    if (!state.activityAccum.size) return;
    const buckets = [...state.activityAccum.values()];
    state.activityAccum.clear();
    await apiFetch("/api/activity", {
      method: "POST",
      body: JSON.stringify({ buckets, deviceId: state.deviceId }),
    });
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
      captureEnabled:
        state.policyScreenshots &&
        state.policyAcknowledged &&
        state.onboardingComplete &&
        !state.privacyPause &&
        state.mode === MODES.WORKING,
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

  function setProject(next) {
    const normalized = normalizeProject(next);
    const previous = state.project;
    if (previous === normalized) return false;
    if (state.mode === MODES.WORKING) {
      commitWorkingSpan();
      state.project = normalized;
      startWorkingSpan();
    } else {
      state.project = normalized;
    }
    state.lastStatusLine = normalized
      ? `Working on ${normalized}`
      : "Unassigned — time counts as unlogged";
    return true;
  }

  function applyAction(payload) {
    const action = payload?.action;
    let projectChanged = false;

    if (Object.prototype.hasOwnProperty.call(payload || {}, "project")) {
      projectChanged = setProject(payload.project);
    }

    if (action === "pause" || action === "break") {
      if (state.mode !== MODES.CLOCKED_OUT) {
        if (state.mode === MODES.WORKING) {
          commitWorkingSpan();
          state.breakStartedAt = Date.now();
        } else if (state.mode === MODES.AUTO_BREAK && !state.breakStartedAt) {
          state.breakStartedAt = Date.now();
        }
        state.mode = MODES.MANUAL_BREAK;
        state.lastStatusLine = "On break";
      }
    } else if (action === "resume") {
      if (state.mode === MODES.MANUAL_BREAK || state.mode === MODES.AUTO_BREAK) {
        if (state.breakStartedAt) {
          state.breaksMs += Date.now() - state.breakStartedAt;
          state.breakStartedAt = null;
        }
        state.mode = MODES.WORKING;
        startWorkingSpan();
        state.idleWarnSent = false;
        state.lastStatusLine = state.project
          ? `Working on ${state.project}`
          : "Working — unassigned time";
      }
    } else if (action === "clock_out") {
      if (state.mode !== MODES.CLOCKED_OUT) {
        commitWorkingSpan();
        if (state.breakStartedAt) {
          state.breaksMs += Date.now() - state.breakStartedAt;
          state.breakStartedAt = null;
        }
        state.mode = MODES.CLOCKED_OUT;
        state.lastStatusLine = "Clocked out";
        void emitEvent("clock_out");
        return buildSnapshot();
      }
    } else if (action === "clock_in") {
      if (state.mode === MODES.CLOCKED_OUT) {
        state.mode = MODES.WORKING;
        startWorkingSpan();
        state.lastStatusLine = "Clocked in — tracking started";
        void emitEvent("clock_in");
        return buildSnapshot();
      }
    } else if (action === "privacy_pause") {
      // Kept for policy/engine compatibility; no employee UI toggle.
      state.privacyPause = Boolean(payload?.enabled);
    }

    void emitEvent("action", {
      action: action || (projectChanged ? "project_change" : "noop"),
      project: state.project,
    });
    return buildSnapshot();
  }

  async function emitClockIn() {
    state.mode = MODES.WORKING;
    if (!state.workingSince) startWorkingSpan();
    state.lastStatusLine = "Clocked in — tracking started";
    await Promise.all([refreshPolicyAndProjects(), enrollDevice()]);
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
    void refreshPolicyAndProjects();
    void enrollDevice();
    setInterval(() => void refreshPolicyAndProjects(), 60_000);

    activityTimer = setInterval(() => {
      void sampleForeground().then((sample) => {
        accumulateActivity(sample);
      });
    }, 5000);
    setInterval(() => void flushActivity(), 30_000);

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
    if (activityTimer) clearInterval(activityTimer);
    void flushActivity();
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
