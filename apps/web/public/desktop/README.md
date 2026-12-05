# DreamPulse Desktop Tracker

This folder serves installers for the web app **Download** page (`/download`).

## Electron app (source of truth)

The full desktop product lives at **`apps/desktop`** in the monorepo:

- `main.js` — Electron main process
- `renderer/` — Tracker UI
- `lib/` — Pulse sync, persistence, screenshots

Run locally:

```bash
cd apps/desktop
npm install
npm start
```

## Downloads

| Platform | URL |
|----------|-----|
| Windows | `/api/desktop/download?platform=win` |
| macOS | `/api/desktop/download?platform=mac` |
| Linux | `/api/desktop/download?platform=linux` |
| Zip bundle | `/api/desktop/download?platform=zip` |

Rebuild `DreamPulse-Tracker.zip` from repo root:

```powershell
powershell -File apps/web/scripts/package-desktop-tracker.ps1
```