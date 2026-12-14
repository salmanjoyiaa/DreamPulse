const { app, BrowserWindow, ipcMain, Menu } = require("electron");
const path = require("path");
const fs = require("fs");
const { createTracker } = require("./lib/tracker");
const { createAuth } = require("./lib/auth");

/** @type {ReturnType<typeof createTracker> | null} */
let tracker = null;
/** @type {ReturnType<typeof createAuth> | null} */
let auth = null;
/** @type {BrowserWindow | null} */
let mainWindow = null;
let trackingStarted = false;

function appIconPath() {
  const ico = path.join(__dirname, "build", "icon.ico");
  const png = path.join(__dirname, "build", "icon.png");
  if (fs.existsSync(ico)) return ico;
  if (fs.existsSync(png)) return png;
  return undefined;
}

function createWindow() {
  Menu.setApplicationMenu(null);

  const icon = appIconPath();
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 1080,
    minHeight: 720,
    backgroundColor: "#0a0a0a",
    title: "DreamPulse",
    show: false,
    autoHideMenuBar: true,
    ...(icon ? { icon } : {}),
    titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "default",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.setMenuBarVisibility(false);
  const reactIndex = path.join(__dirname, "dist-renderer", "index.html");
  const legacyIndex = path.join(__dirname, "renderer", "index.html");
  mainWindow.loadFile(fs.existsSync(reactIndex) ? reactIndex : legacyIndex);
  mainWindow.once("ready-to-show", () => {
    mainWindow?.show();
  });
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

function ensureTracker() {
  if (tracker) return tracker;
  tracker = createTracker({
    getAccessToken: () => auth?.getAccessToken() ?? Promise.resolve(null),
    getUser: () => auth?.getUser() ?? null,
  });
  return tracker;
}

async function startTrackingAfterAuth() {
  const t = ensureTracker();
  if (!trackingStarted) {
    t.start();
    trackingStarted = true;
    await t.emitClockIn();
  }
  return t.sample();
}

if (process.platform === "win32") {
  app.setAppUserModelId("com.dreamstays.dreampulse");
}

app.whenReady().then(async () => {
  auth = createAuth(app.getPath("userData"));
  createWindow();

  const restored = await auth.restore().catch(() => null);
  if (restored) {
    await startTrackingAfterAuth();
    mainWindow?.webContents.send("auth:changed", {
      authenticated: true,
      user: auth.getUser(),
    });
  }

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  tracker?.stop();
});

ipcMain.handle("auth:status", async () => {
  const user = auth?.getUser() ?? null;
  return {
    authenticated: Boolean(user),
    user,
  };
});

ipcMain.handle("auth:signIn", async (_event, payload) => {
  try {
    const session = await auth.signIn(payload?.email, payload?.password);
    await startTrackingAfterAuth();
    return { ok: true, user: session };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
});

ipcMain.handle("auth:signOut", async () => {
  tracker?.stop();
  trackingStarted = false;
  tracker = null;
  await auth?.signOut();
  return { ok: true };
});

ipcMain.handle("pulse:sample", async () => {
  if (!trackingStarted) return null;
  return tracker?.sample() ?? null;
});

ipcMain.handle("pulse:action", async (_event, payload) => {
  if (!trackingStarted) return null;
  return tracker?.act(payload) ?? null;
});

ipcMain.handle("tracker:flush", async () => {
  if (!trackingStarted) return null;
  await tracker?.flush();
  return tracker?.sample() ?? null;
});
