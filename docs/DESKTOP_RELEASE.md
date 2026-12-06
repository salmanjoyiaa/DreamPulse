# Desktop installer releases (Windows, macOS, Linux)

DreamPulse desktop builds are produced by GitHub Actions when you push a version tag. Artifacts attach to a GitHub Release; the web app then redirects employees to those URLs via environment variables.

**This build:** Windows NSIS is the supported installer. Point `DESKTOP_WIN_INSTALLER_URL` (see `apps/web/.env.example`) at the Release `.exe`. macOS/Linux packaging remains a follow-on — env vars `DESKTOP_MAC_INSTALLER_URL` / `DESKTOP_LINUX_INSTALLER_URL` are reserved; the download API returns `coming_soon` until those assets exist.

## Prerequisites

- Code committed on the branch you want to release (usually `main`)
- GitHub Actions enabled for this repository
- Access to Vercel (or host) env vars for the web app

## Step-by-step

### 1. Bump the desktop package version

Edit `apps/desktop/package.json` and set `"version"` (example `1.0.5`).

Electron Builder names installers from this version:

| Platform | Artifact pattern |
|----------|------------------|
| Windows  | `DreamPulse-Setup-{version}.exe` |
| macOS    | `DreamPulse-{version}-mac.dmg` |
| Linux    | `DreamPulse-{version}-linux.AppImage` and `.deb` |

The **git tag name does not rename the files** — keep tag and `package.json` version aligned for clarity.

### 2. Commit and tag

```bash
git add apps/desktop/package.json
git commit -m "Release desktop v1.0.5"
git tag desktop-v1.0.5
git push origin main
git push origin desktop-v1.0.5
```

Tag pattern required by CI: **`desktop-v*`** (see `.github/workflows/desktop-release.yml`).

### 3. Wait for the workflow

Actions runs a matrix on `windows-latest`, `macos-latest`, and `ubuntu-latest`. On a tag push, `softprops/action-gh-release` uploads `.exe`, `.dmg`, `.AppImage`, and `.deb` from `apps/desktop/dist/`.

Notes:

- **Manual “Run workflow”** (`workflow_dispatch`) builds but **does not** publish release assets unless the ref is a tag.
- Builds are **unsigned** today — Windows SmartScreen and macOS Gatekeeper may warn until signing/notarization is added.
- If a Mac/Linux step falls back to a `dir` build, that OS may not produce an installer file for the release.

### 4. Point the web app at the new installers

Open the GitHub Release for `desktop-v1.0.5` and copy each asset URL. Set on Vercel (Production):

```bash
DESKTOP_WIN_INSTALLER_URL=https://github.com/<org>/<repo>/releases/download/desktop-v1.0.5/DreamPulse-Setup-1.0.5.exe
DESKTOP_MAC_INSTALLER_URL=https://github.com/<org>/<repo>/releases/download/desktop-v1.0.5/DreamPulse-1.0.5-mac.dmg
DESKTOP_LINUX_INSTALLER_URL=https://github.com/<org>/<repo>/releases/download/desktop-v1.0.5/DreamPulse-1.0.5-linux.AppImage
```

Redeploy the web app after changing env vars.

Employee path: sign in → complete onboarding → **Download tracker** (`/download`) → platform button → `/api/desktop/download?platform=win|mac|linux` → 302 to the env URL.

If Mac/Linux URLs are empty, the API returns **501** `coming_soon`.

### 5. Verify

1. Confirm all three assets appear on the GitHub Release.
2. From a signed-in employee session, download each platform (or Win only if Mac/Linux not ready).
3. Install and sign in with the same work email/password.

## Common pitfalls

| Issue | Fix |
|-------|-----|
| Tag `v1.0.5` instead of `desktop-v1.0.5` | CI will not match the `desktop-v*` filter |
| Env still points at an old repo/tag | Update all three `DESKTOP_*_INSTALLER_URL` values |
| Version in package.json ≠ release files | Bump `package.json` before tagging |
| Cloudflare CDN | Optional later; GitHub Releases are the source of truth for now |

## Related files

- `.github/workflows/desktop-release.yml`
- `apps/desktop/package.json`
- `apps/web/app/download/page.tsx`
- `apps/web/app/api/desktop/download/route.ts`
