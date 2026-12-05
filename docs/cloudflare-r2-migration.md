# Cloudflare R2 migration (deferred)

DreamPulse currently serves desktop installers from **GitHub Releases** via authenticated `/api/desktop/download`.

When ready to move to Cloudflare R2:

1. Create an R2 bucket (e.g. `dreampulse-desktop`).
2. Upload Win/Mac/Linux artifacts from GitHub Actions to R2 (or dual-publish).
3. Set `DESKTOP_WIN_INSTALLER_URL`, `DESKTOP_MAC_INSTALLER_URL`, `DESKTOP_LINUX_INSTALLER_URL` to R2 public or signed URLs.
4. Point electron-updater `publish` provider to a generic feed hosted on your branded HTTPS domain.
5. Keep the employee Download UI unchanged — only the API backend URL changes.

Do not expose raw bucket URLs in marketing; keep downloads behind authenticated employee routes.
