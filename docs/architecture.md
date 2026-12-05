# DreamPulse architecture

See the production build plan for full scope. Summary:

- **apps/web** — Next.js marketing, auth, employee, org admin, platform.
- **apps/desktop** — Electron tracker (React/Vite renderer target).
- **packages/** — shared config, types, validation, tracking-core, entitlements, ui.
- **supabase/** — schema `dreampulse`, migrations, RLS, RPCs.
- **CI** — GitHub Actions for web CI and multi-OS desktop releases.
- **Hosting** — Vercel (web), Supabase (DB/Auth/Storage), GitHub Releases (installers; R2 later).

Provisioning: platform superadmin → org + admin credentials → admin creates teams/employees → onboarding → desktop.
