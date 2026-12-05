# DreamPulse security notes

- RLS enabled on `dreampulse` tenant tables; membership-scoped helpers.
- Platform admins live in `dreampulse.platform_admins` (separate from org roles).
- Service role only on server; never in Electron renderer.
- Onboarding gate blocks incomplete profiles.
- Screenshots: private bucket `screenshots`, 7-day retention (cron TBD).
- Installers: GitHub Releases behind authenticated download API.
- Isolation tests: Playwright + API IDOR checks in Phase 8.
