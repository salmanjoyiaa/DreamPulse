/**
 * Bridge to the Rust layer. Outside Tauri (plain `vite` in a browser, used for UI work and tests)
 * every call falls back to a harmless browser equivalent, so the app still runs.
 */
import { invoke } from "@tauri-apps/api/core";

export const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

let lastInput = Date.now();
if (!isTauri && typeof window !== "undefined") {
  for (const e of ["mousemove", "keydown", "mousedown", "wheel", "touchstart"]) window.addEventListener(e, () => (lastInput = Date.now()), { passive: true });
}

export async function idleSeconds(): Promise<number> {
  if (!isTauri) return Math.floor((Date.now() - lastInput) / 1000);
  try {
    return await invoke<number>("idle_seconds");
  } catch {
    return 0; // Unknown idle time never starts a break on its own.
  }
}

export type ActiveWindow = { app_name: string; title: string };
export async function activeWindow(): Promise<ActiveWindow | null> {
  if (!isTauri) return { app_name: "DreamPulse", title: document.title };
  try {
    return await invoke<ActiveWindow | null>("active_window");
  } catch {
    return null;
  }
}

export type ScreenCapture = { jpeg_base64: string; width: number; height: number; bytes: number };
export async function captureScreen(maxWidth = 1600, quality = 70): Promise<ScreenCapture | null> {
  if (!isTauri) return null;
  return invoke<ScreenCapture>("capture_screen", { maxWidth, quality });
}

export async function setTrayStatus(text: string) {
  if (!isTauri) {
    document.title = text;
    return;
  }
  await invoke("set_tray_status", { text }).catch(() => {});
}

export type DeviceInfo = { os: "macos" | "windows" | "linux"; osVersion: string; hostname: string };
export async function deviceInfo(): Promise<DeviceInfo> {
  if (!isTauri) {
    const ua = navigator.userAgent;
    return { os: /Mac/.test(ua) ? "macos" : /Win/.test(ua) ? "windows" : "linux", osVersion: "browser", hostname: "Browser preview" };
  }
  const os = await import("@tauri-apps/plugin-os");
  const p = os.platform();
  // The name only labels the computer in the admin's device list, so sign-in never depends on it.
  const hostname = await os.hostname().catch(() => null);
  return { os: p === "macos" ? "macos" : p === "windows" ? "windows" : "linux", osVersion: os.version(), hostname: hostname || "Computer" };
}

export const APP_VERSION = __APP_VERSION__;

/** Starts DreamPulse when the person signs in to their computer, once, on first use. They can turn it off in OS settings. */
export async function ensureAutostart(): Promise<void> {
  if (!isTauri) return;
  try {
    const { enable, isEnabled } = await import("@tauri-apps/plugin-autostart");
    if (!(await isEnabled())) await enable();
  } catch {
    /* not fatal: the app still works when started by hand */
  }
}
