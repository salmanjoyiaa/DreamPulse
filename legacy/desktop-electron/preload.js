const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("dreampulse", {
  getAuthStatus: () => ipcRenderer.invoke("auth:status"),
  signIn: (email, password) =>
    ipcRenderer.invoke("auth:signIn", { email, password }),
  signOut: () => ipcRenderer.invoke("auth:signOut"),
  onAuthChanged: (callback) => {
    if (typeof callback !== "function") return () => {};
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on("auth:changed", listener);
    return () => ipcRenderer.removeListener("auth:changed", listener);
  },
  samplePulse: () => ipcRenderer.invoke("pulse:sample"),
  act: (payload) => ipcRenderer.invoke("pulse:action", payload),
  flushQueue: () => ipcRenderer.invoke("tracker:flush"),
  onUpdate: (callback) => {
    if (typeof callback !== "function") return () => {};
    const listener = (_event, snapshot) => callback(snapshot);
    ipcRenderer.on("tracker:update", listener);
    return () => ipcRenderer.removeListener("tracker:update", listener);
  },
});
