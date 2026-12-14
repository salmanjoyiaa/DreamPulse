# DreamPulse: Master Build Prompt for Claude Code

Paste everything below the line into Claude Code, started in the project root.

---

You are a principal engineer and a senior QA engineer. Build **DreamPulse**, a transparent workforce time-tracking platform for property management and short-term rental teams. Work in phases. Finish and verify each phase before starting the next. Do not stop to ask questions: make a reasonable choice, record it in `docs/DECISIONS.md`, and continue.

## 0. Analyze the current directory first
1. List every file. Read all of it before writing code.
2. Treat these as the **visual source of truth** and open each image: `DreamPulse-0*-*.png`, `DreamPulse-1*-*.png`, `DreamPulse-2-employee-dashboard.png`, `DreamPulse-3-desktop-tracker.png`, `DreamPulse-4-homepage.png`, `DreamPulse-homepage.html`, and any `dreampulse-*.html/png`.
3. Write `docs/DESIGN_INVENTORY.md`: for every image, list the route it becomes, its components, its data, and its states (loading, empty, error, populated). Extract design tokens (colors, radii, spacing, type scale) into `tokens.css` and the Tailwind theme.
4. If a requirement conflicts with a design, follow the design for look and this prompt for behavior.

## 1. Product rules (non-negotiable)
- **Transparency:** tracking is never hidden. Employees always see a "Tracking on · visible to you" indicator, see every capture of themselves, and see exactly what is collected ("What is collected" page).
- Captures run only inside the assigned work window, skip private windows, run every N minutes (policy), and are auto-deleted after the retention period (default 7 days).
- Interaction coverage is a signal, never a performance score. No ranking of people anywhere.
- Corrections go through approval. No silent edits. Every sensitive action is written to an **append-only audit log**, including each admin view of a capture with a reason.

## 2. Stack
- Monorepo (pnpm + Turborepo): `apps/web` (Next.js 15 App Router, React 19, TypeScript strict), `apps/desktop` (Tauri 2 + React; Electron only if Tauri cannot do something required), `packages/ui`, `packages/db`, `packages/config`, `supabase/`, `e2e/`.
- UI: Tailwind v4, shadcn/ui (Radix), lucide-react, TanStack Table and Query, react-hook-form + zod, Recharts for charts, `cmdk` for the ⌘K palette, `sonner` for toasts, `next-themes` (dark is the default and the design).
- Fonts: **Familjen Grotesk** for UI and display numerals (tabular figures on all times), **Geist Mono** for IDs, logs and shortcuts. Load via `next/font`, no layout shift.
- Backend: Supabase (Postgres, Auth, Storage, Realtime). Business logic in Postgres functions and Next.js Route Handlers / Server Actions validated with zod. Generate DB types into `packages/db`.

## 3. Roles and routes
Roles: `super_admin` (platform), `admin` (company owner or admin), `employee`. Enforce in middleware and in RLS.

**Marketing (public):** `/` (match `DreamPulse-4-homepage.png`, adding the shift-timeline pulse header from `dreampulse-home.html`), `/product`, `/solutions`, `/security`, `/resources`, `/pricing`, `/demo` (book a demo form), `/login`, `/forgot-password`, `/legal/privacy`, `/legal/terms`, 404, 500.

**Super admin `/platform`:** overview (01), companies (02, with the create-company drawer), provisioning, system health, jobs and retention, storage, audit log, access reviews, privacy requests, plans and usage, settings, **seed data manager** (see section 5).

**Admin `/app`:** dashboard (03), live status, people and teams (04), departments, attendance (05), shifts, leave and approvals (08), screenshots (07), activity (06), projects (09), policies and devices (10), reports (CSV and PDF export), security and audit, settings.

**Employee `/me`:** dashboard (`DreamPulse-2-employee-dashboard.png`), timesheet, projects, my captures (gallery plus delete request), leave, what is collected, policy and devices.

**Desktop app** (match `DreamPulse-3-desktop-tracker.png` exactly): project list with running state, giant tabular timer, Pause / Take a break / Clock out with `P` and `B` shortcuts, pulse timeline with hour axis and goal marker, idle check (warning 4:00, auto-break 5:00, auto-resume on input), sync status bar, offline queue (local SQLite), capture within the work window only, tray icon, auto-update, signed installers for macOS, Windows and Linux.

**The Pulse:** one shared `<Pulse />` component (SVG). Beats while working, flat line on break, dotted on idle, dotted faint for the future, glowing "now" dot, hour axis, goal marker. Use it in the tracker, the employee dashboard, live status rows, the tenant heartbeat table, and the marketing hero. Respect `prefers-reduced-motion`.

## 4. Data model (Supabase migrations in `supabase/migrations`)
Tables (all with `company_id` except platform tables): `companies`, `plans`, `profiles`, `memberships(role)`, `departments`, `teams`, `team_members`, `shifts`, `shift_assignments`, `projects`, `project_assignments`, `time_entries(kind: work|break|auto_break|idle)`, `breaks`, `attendance_days`, `time_corrections(status)`, `leave_types`, `leave_balances`, `leave_requests(status)`, `shift_swaps`, `devices`, `device_heartbeats`, `capture_policies(version, status)`, `captures(storage_path, skipped_reason, expires_at)`, `activity_samples`, `app_usage`, `site_usage`, `privacy_requests`, `provisioning_requests`, `invites`, `audit_log` (append-only: no UPDATE or DELETE grants, plus a trigger that raises), `jobs`, `retention_runs`, `seed_batches`.

- **RLS on every table.** Employees see only their own rows. Admins see their company. Super admin sees platform tables and tenant metadata, and reads tenant captures only through an audited function that requires a reason.
- Storage: private `captures` bucket, signed URLs with short expiry, per-company path prefix, a scheduled retention job that deletes expired objects and logs the run.
- Realtime channel for live status. Indexes on `(company_id, user_id, started_at)`.
- Write **pgTAP tests** that prove cross-tenant and cross-user reads fail.

## 5. Seed data: loadable and fully deletable
- Seed the demo company **Dream Stays** and the tenants in the designs (Harbor & Key Rentals, Northwind Hospitality, Meridian Suites, Alder Co-living, Skyline Stays), the people from the designs (Aisha Khan owner admin, Daniel Reyes, Amara Okafor, Priya Nair, Sofia Marín, Lucas Meyer, Hana Sato, Tomás Barros), 4 weeks of attendance, breaks, projects, leave, captures (generated placeholder images, never real screenshots), activity, devices and policies.
- Every seeded row carries `seed_batch_id` and the batch is recorded in `seed_batches`. Seeded auth users get `app_metadata.is_seed = true`.
- Commands: `pnpm seed` (load), `pnpm seed:delete` (remove only that batch: rows, storage objects and demo users, in dependency order, in a transaction), `pnpm seed:status`.
- Super admin UI at `/platform/settings/seed-data`: load, reload and **Delete all demo data** with a typed confirmation. Real data is never touched. Test this explicitly.
- Seeding is refused when `APP_ENV=production` unless `ALLOW_SEED=true`.

## 6. Installer and setup
- `pnpm dreampulse:install` (interactive CLI): checks Node, pnpm, Supabase CLI and Git; validates `.env`; links or creates the Supabase project; runs migrations; creates the storage bucket and policies; creates the first super admin; asks whether to load demo data; prints the local URL. It is idempotent and has `--yes` and `--dry-run`.
- `.env.example` with every variable documented. Validate env at boot with zod and fail fast with a readable message.
- Desktop installers are built by CI (below) and attached to GitHub Releases. The marketing site has a Download page that links the latest release per OS.

## 7. CI/CD (GitHub Actions)
- `ci.yml` on pull request: install with cache, lint, typecheck, unit tests (Vitest), pgTAP against a Supabase local stack, build, Playwright E2E, axe accessibility checks, visual regression, upload reports.
- `deploy.yml` on `main`: run CI, `supabase db push` to the target project, deploy to **Vercel** with the Vercel CLI (`vercel pull`, `vercel build --prod`, `vercel deploy --prebuilt --prod`). Preview deploys per pull request with a PR comment. Secrets documented in `docs/DEPLOY.md`.
- `release-desktop.yml` on tag `v*`: matrix build (macOS, Windows, Linux) with Tauri, code signing and notarization hooks driven by secrets (skip gracefully if secrets are absent), publish installers and the updater manifest.
- `seed-reset.yml` (manual): reset and reseed a **staging** project only.

## 8. QA: work like a senior QA engineer
- Write `docs/TEST_PLAN.md` first: scope, risk list, test matrix (role × page × state), data needs, exit criteria.
- **Playwright E2E**, one spec per area: auth (login, wrong password, forgot password, session expiry, role redirects, logout), role guards (employee cannot open `/app` or `/platform`), attendance (clock in, break, auto-break, resume, clock out, correction request and approval), projects and time logging, leave request and approval, screenshots (capture list, detail, flag, privacy skip, employee sees own captures, admin view is audited), reports (filters, CSV and PDF export contents), policies (draft, approval, versioning), devices (enroll, revoke), people (invite, edit, deactivate), super admin (provision tenant, approve policy, delete seed data), marketing (every link, form validation, responsive).
- Cover empty, loading, error, offline and slow-network states, form validation, keyboard navigation, focus order, and screen-reader names. Run axe on every route. Test at 375, 768, 1280 and 1920 widths.
- Visual snapshots for every route against the design images. Report differences in `docs/DESIGN_DIFFS.md` and fix them.
- Security tests: RLS bypass attempts, IDOR on capture URLs, signed URL expiry, rate limits on login, CSRF, secure headers, audit log immutability.
- Performance: Lighthouse CI budgets on the marketing pages (LCP under 2.5 s), and list virtualization on tables over 200 rows.
- Every bug found: write a failing test, fix it, keep the test.

## 9. Polish and quality bar
- Every page matches its design: spacing, type scale, radii, glow, chart styling, status chips. Add hover, focus, active, disabled, skeleton and empty states, toasts and confirmation dialogs.
- Responsive down to tablet for admin pages and down to mobile for marketing and `/me`.
- Command palette (⌘K), date range picker, compact density toggle, CSV export, URL-synced filters.
- Copy is clear and professional. No lorem ipsum, no dead buttons, no console errors, no TODOs left in shipped code.
- Provide Storybook (or an equivalent `/design` route) for `packages/ui`.

## 10. Order of work
1. Inventory and tokens. 2. Monorepo scaffold, CI skeleton. 3. DB migrations, RLS, pgTAP. 4. Auth and role routing. 5. `packages/ui` including `<Pulse />`. 6. Seed system. 7. Employee flows and desktop app. 8. Admin pages. 9. Super admin pages. 10. Marketing site. 11. Installer CLI. 12. Full E2E, accessibility, visual and security passes. 13. Docs and release.

## 11. Definition of done
- `pnpm dreampulse:install --yes` produces a working local environment from a clean clone.
- `pnpm seed` then `pnpm seed:delete` leaves the database exactly as before (a test proves it).
- All CI jobs pass, the Vercel production deploy is live, and desktop installers attach to a tagged release.
- Every route in section 3 exists, is reachable, is role-protected, and matches its design.
- `README.md`, `docs/ARCHITECTURE.md`, `docs/DEPLOY.md`, `docs/TEST_PLAN.md`, `docs/DECISIONS.md` and a final `docs/QA_REPORT.md` (what was tested, what passed, known gaps) are written.

Begin with Phase 0 now. After each phase, print a short status: done, verified how, next.
