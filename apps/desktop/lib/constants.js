/** Idle warning at 4 minutes, auto-break at 5 minutes (seconds). */
const IDLE_WARN_SECONDS = 4 * 60;
const IDLE_AUTO_BREAK_SECONDS = 5 * 60;
/** Treat as active again when system idle drops below this (seconds). */
const IDLE_ACTIVE_THRESHOLD_SECONDS = 12;

const HEARTBEAT_MIN_MS = 30 * 1000;
const HEARTBEAT_MAX_MS = 60 * 1000;

const SCREENSHOT_INTERVAL_MS = 5 * 60 * 1000;

module.exports = {
  IDLE_WARN_SECONDS,
  IDLE_AUTO_BREAK_SECONDS,
  IDLE_ACTIVE_THRESHOLD_SECONDS,
  HEARTBEAT_MIN_MS,
  HEARTBEAT_MAX_MS,
  SCREENSHOT_INTERVAL_MS,
};