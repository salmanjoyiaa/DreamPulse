const { execFile } = require("child_process");
const { promisify } = require("util");

const execFileAsync = promisify(execFile);

const BROWSER_NAMES = new Set([
  "chrome",
  "msedge",
  "edge",
  "firefox",
  "brave",
  "opera",
  "chromium",
  "safari",
  "arc",
]);

function parseBrowserSite(appName, windowTitle) {
  const base = String(appName || "")
    .replace(/\.exe$/i, "")
    .trim()
    .toLowerCase();
  if (!BROWSER_NAMES.has(base)) return null;
  const title = String(windowTitle || "").trim();
  if (!title) return null;
  // Typical: "Page title - Google Chrome" / "… — Mozilla Firefox"
  const cleaned = title
    .replace(/\s*[-—|]\s*(Google Chrome|Microsoft Edge|Mozilla Firefox|Brave|Opera|Arc|Safari).*$/i, "")
    .trim();
  if (!cleaned || cleaned.length < 2) return null;
  // Prefer host-like tokens if present
  const hostMatch = cleaned.match(/\b([a-z0-9-]+\.)+[a-z]{2,}\b/i);
  return {
    kind: "site",
    label: hostMatch ? hostMatch[0].toLowerCase() : cleaned.slice(0, 120),
    bundleOrHost: hostMatch ? hostMatch[0].toLowerCase() : base,
  };
}

async function sampleWindowsForeground() {
  const script = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public class Fg {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
}
"@
$hwnd = [Fg]::GetForegroundWindow()
if ($hwnd -eq [IntPtr]::Zero) { '{}' ; return }
$sb = New-Object System.Text.StringBuilder 512
[void][Fg]::GetWindowText($hwnd, $sb, $sb.Capacity)
$pidOut = 0
[void][Fg]::GetWindowThreadProcessId($hwnd, [ref]$pidOut)
$proc = Get-Process -Id $pidOut -ErrorAction SilentlyContinue
$obj = [ordered]@{
  app = if ($proc) { $proc.ProcessName } else { 'Unknown' }
  title = $sb.ToString()
}
$obj | ConvertTo-Json -Compress
`;
  const { stdout } = await execFileAsync(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-Command", script],
    { windowsHide: true, timeout: 4000, maxBuffer: 1024 * 64 },
  );
  const raw = String(stdout || "").trim();
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function sampleForeground() {
  try {
    if (process.platform === "win32") {
      const win = await sampleWindowsForeground();
      if (!win?.app) return null;
      const appLabel = String(win.app).replace(/\.exe$/i, "");
      const site = parseBrowserSite(appLabel, win.title);
      return {
        app: {
          kind: "app",
          label: appLabel,
          bundleOrHost: appLabel.toLowerCase(),
        },
        site,
        title: win.title || "",
      };
    }
  } catch {
    return null;
  }
  return null;
}

module.exports = { sampleForeground, parseBrowserSite };
