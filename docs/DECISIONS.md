# Decisions

Choices made while building DreamPulse from `DREAMPULSE_MASTER_PROMPT.md`. Newest last. Each entry: decision, why, consequence.

## D-001 · Evolve the existing codebase; do not rewrite it (2026-12-14)
The prompt reads as a greenfield build, but the repo already holds a deployed product: Next.js web app with `/admin`, `/dashboard`, `/platform`, `/manager`, an Electron desktop tracker, 7 Supabase migrations, seed SQL, and CI workflows. A rewrite would throw away working, deployed features and live data.
**Consequence:** every phase is a gap analysis plus migration toward the prompt's target, with the existing app kept working between phases.

## D-002 · Keep Next.js 16 and React 19.3 (prompt says Next 15)
Next 16.5 is installed and deployed. Downgrading gains nothing and costs churn. Everything the prompt needs from 15 (App Router, Server Actions, Route Handlers, `next/font`) exists in 16.

## D-003 · Move to pnpm + Turborepo in Phase 2
The repo uses npm workspaces and `apps/desktop` sits outside them. The prompt's commands (`pnpm seed`, `pnpm dreampulse:install`) and CI caching assume pnpm. Migration: add `pnpm-workspace.yaml` and `turbo.json`, delete the three `package-lock.json` files, update the Vercel install command and CI.

## D-004 · ~~Keep the existing `dreampulse` schema and map table names~~ (superseded by D-015)
The live schema uses `dreampulse.*` with different names. Renaming tables under a production database is high risk for no user benefit. Mapping:

| Prompt name | Existing table |
|---|---|
| `companies` | `organizations` |
| `memberships(role)` | `organization_memberships` |
| `team_members` | `team_memberships` |
| `shifts` | `shift_templates` |
| `time_entries` | `work_intervals` (+ `attendance_sessions`, `attendance_events`) |
| `attendance_days` | `daily_employee_summaries` |
| `capture_policies` | `policy_versions` |
| `captures` | `screenshots` |
| `activity_samples` / `app_usage` / `site_usage` | `activity_buckets` (split in Phase 3 if needed) |
| `invites` | `organization_invitations` |
| `audit_log` | `audit_events` |
| `provisioning_requests` | `contact_requests` (+ new table) |

Missing tables (`plans`, `breaks`, `time_corrections`, `leave_balances`, `shift_swaps`, `device_heartbeats`, `privacy_requests`, `jobs`, `retention_runs`, `seed_batches`) are added in Phase 3 as additive migrations. Generated types and docs use the existing names. `seed_batch_id` is added to every tenant table.

## D-005 · Roles: `super_admin`, `admin`, `employee`; existing `owner` and `manager` map onto them
Existing roles are `superadmin`, `owner`, `admin`, `manager`, and members. `owner` stays as an admin with ownership flag (Aisha Khan is "Owner · Admin" in the designs). `manager` becomes a team-lead flag on `team_memberships` that can approve for their team, so the `/manager` routes fold into `/app` with permanent redirects.

## D-006 · Routes: `/admin` → `/app`, `/dashboard` → `/me`, `/manager` → `/app`
The prompt's route names win. Old paths get permanent (308) redirects in `next.config.ts` so bookmarks and the installed desktop app keep working.

## D-007 · Desktop: migrate Electron → Tauri 2 in Phase 7 (done, see D-027)
Tauri 2 covers every requirement: idle time (`user-idle` crate), screen capture (`xcap` crate), active window and private-window detection (platform APIs from Rust), tray, updater plugin, SQLite plugin, signed bundles on all three OSes. Electron is not required for anything, so the prompt says Tauri. The Electron app stays shippable until the Tauri build reaches parity, then is removed.

## D-008 · Fonts: Familjen Grotesk + Geist Mono replace Plus Jakarta Sans + Outfit
Prompt requirement. Loaded through `next/font/google` with `display: swap` and size-adjusted fallbacks. Tabular figures on every time value via the `tabular` utility.

## D-009 · Token values come from the homepage HTML and images, not `.cursor/rules/dreampulse-brand.mdc`
The brand rule lists `#0C0B09 / #FF6934 / #FFAD52`; the design HTML uses `#090706 / #FA6436 / #FAAC36`, and the PNGs match the HTML. The design is the source of truth, so `packages/ui/src/tokens.css` uses the HTML values. The brand rule gets updated to match in Phase 5.

## D-010 · Where two designs show the same screen, the numbered "files 4" set wins
`DreamPulse-01` beats `DreamPulse-0` for `/platform`; `DreamPulse-03` beats `DreamPulse-1` for `/app`. Panels unique to the older images (capture-policy column, security counters, workforce table with device and sync, Compact toggle) are reused on `/platform/health`, `/app/live` and elsewhere. See `docs/DESIGN_INVENTORY.md`.

## D-011 · `dreampulse-home.html` does not exist; use the pulse line from `DreamPulse-homepage.html`
The prompt mentions a shift-timeline pulse header from `dreampulse-home.html`. No such file is in the repo. The homepage HTML already draws a pulse line (`.pl`) across the hero, so the marketing hero uses `<Pulse variant="hero" />` in that position.

## D-012 · The tracker's pulse timeline goes under the main timer
`DreamPulse-3` has no pulse timeline but the prompt requires one. The empty band between the action buttons and the automatic-break card is where it fits without changing anything else in the layout.

## D-013 · ~~Keep the scoped assistant (`/chat`) and Groq integration~~ (superseded by D-016)
Not in the prompt, but it is a shipped feature from commit e89d09e. It stays, role-guarded, and is listed as outside the prompt's scope in `QA_REPORT.md`.

## D-014 · Repo hygiene
`DreamPulse-homepage (2).html` (11 MB) is a byte-identical copy of `design-references/DreamPulse-homepage.html`; it is removed in Phase 2. Untracked local artifacts (`files (3).zip`, `files (4).zip`, `.tmp-*.png`, `.cursor/mcp.json`) are never committed; `.gitignore` gains `*.zip`, `.tmp-*` and `.cursor/mcp.json`.

## D-015 · New v1 schema under `dreampulse`; the old one is renamed, not dropped
The mapping in D-004 left RLS gaps (anonymous access to the live board, tenant-wide screenshot reads) that were cheaper to close with a clean schema than to patch. Migration `20261214000000` renames the old schema to `dreampulse_legacy` and revokes API access; nothing is deleted. Tables use the prompt's names. Writes go through `SECURITY DEFINER` functions that raise `P0001` with a machine code in `hint`; private helpers live in `dreampulse_private`.

## D-016 · Drop the scoped assistant (`/chat`) and the Groq key
It was outside the prompt, sent workforce data to a third-party model, and had no policy coverage. Removed with the old app; `GROQ_API_KEY` is gone from the environment contract.

## D-017 · `proxy.ts`, not `middleware.ts`
Next 16 renamed middleware to proxy. It only refreshes sessions on protected paths and never calls Supabase on public pages (cold calls there caused edge timeouts on Vercel). Layouts are the real guard.

## D-018 · `cacheComponents` stays off
Nearly every page is per-user and per-request; partial prerendering would add complexity without a cache hit to show for it. Marketing pages are static anyway.

## D-019 · "Pause" is stored as an `idle` entry
The prompt has Pause, Break and Auto-break. A pause is time the person chose not to count and not to call a break, which is what `idle` already meant in the timeline and totals. No fourth kind.

## D-020 · Seed users get reserved `.example` addresses
Seeded accounts use RFC 2606 `.example` domains, which can never receive mail, so loading demo data on a real project cannot email anyone. Demo admins get verified TOTP factors through `seed_mfa_factors`, which refuses any user without a `seed_batch_id`.

## D-021 · Seed data is a snapshot of "now"; delete is by batch
Live statuses and heartbeats are written relative to load time and age normally, so a demo should start with a reload (Platform → Demo data, or `seed-reset.yml` on staging). Deletion removes rows, files and auth users by `seed_batch_id`, never by name or domain, so real data is untouched. `remove_time` from the first draft was dropped: delete-and-reload is simpler and exact.

## D-022 · No employee directory
Employees see their own data and their team's names where a feature needs them (shift swaps), via `colleagues()`. A company-wide directory was not asked for and would widen what employees can read about each other.

## D-023 · Project budgets are hours per month
Total-lifetime budgets showed four-figure percentages for long-running work. Monthly budgets compare against month-to-date hours from `project_hours()`.

## D-024 · Aggregates run in SQL functions
PostgREST caps responses at 1,000 rows. Reports, activity, attendance and platform metrics use `SECURITY INVOKER` functions (RLS still applies) or service-role functions behind a super-admin check; CSV exports paginate with `.range()`.

## D-025 · Suspended and archived companies are closed in the web app and the database
`require_member()` refuses tracking writes for companies that are not active or onboarding, and `requireArea()` sends their members to `/no-access?reason=suspended`. Data stays for export.

## D-026 · Captures are revealed through a 60-second signed URL after a logged reason
Admins see frosted tiles; no image bytes reach the browser until `reveal_capture` has written the audit row (reason of at least 8 characters, kept in the company’s audit log). The signed URL expires after 60 seconds.

## D-027 · Desktop: thin Rust layer, product logic in TypeScript
Idle time, the focused window, screen capture and the tray are native; everything else (state machine, queue, policy decisions) is TypeScript shared with the web through `packages/core`, so the rules are tested once. Sign-in goes through `/api/desktop/session` so usernames and rate limits match the web login. The offline queue is SQLite (`tauri-plugin-sql`); events keep their real timestamps and replay in order. Website domains are not collected by the desktop app: getting them reliably needs a browser extension, which is out of scope, so `site_usage` is fed only by imports and demo data.

## D-028 · Button default variant is primary
Most actions on a page are the primary action of a form or dialog; secondary buttons are marked explicitly.

## D-029 · Email sign-in on, public sign-up off
Admins create accounts and invites; there is no self-service sign-up. Password resets use Supabase email.

## D-030 · Cron jobs run hourly (Vercel Pro)
Retention and rollup run hourly and health every 10 minutes. Hobby plans allow daily crons only; DEPLOY.md says how to adapt.

## D-031 · `--faint` text raised to #8a837d
axe flagged the design's faint grey (#6b6561) at 3.4:1 on the dark background. The new value keeps the hierarchy and passes AA (5:1). White text on the brand orange measures 3.0:1; it is kept on large primary buttons, which is the brand's signature, and replaced with dark text on small badges. Noted as a known gap in QA_REPORT.

## D-032 · Server components may read the clock
React Compiler's purity rule flags `Date.now()` in render. Server components render once per request, so the rule is turned off only for `page.tsx`, `layout.tsx` and `route.ts`; client components use a shared `useNow()` store instead.

## D-033 · The installer never edits a file that points at another Supabase project
Local installs write `apps/web/.env.development.local`; hosted installs write `.env.local`. If a target file names a different Supabase host, the installer leaves it alone and says so.


## D-034 · Features are the plan plus per-company overrides
`companies.feature_overrides` stores only differences from the plan, so changing a plan still changes everything not overridden. A super admin sets them on the company page (audited). `/app` and `/me` hide the matching navigation and send direct visits to a "not on your plan" page. Attendance and breaks cannot be switched off. Feature switches are packaging, not security: if they cannot be read, nothing is locked.

## D-035 · Installers are offered only inside the dashboards
`/download` on the website redirects to `/me/download`, so only signed-in members see installer links. The links come from Platform → Settings (per OS), falling back to the latest GitHub release.

## D-036 · Pricing says "Contact us"; the address is a platform setting
Prices are quoted per customer. The sales email and a short note are set by a super admin in Platform → Settings, read anonymously through `public_settings()`, and shown on Pricing and in the footer. Marketing pages revalidate every five minutes and immediately after a save.

## D-037 · Permanent deletion needs deactivation first, a reason, and a typed confirmation
`delete_member` removes the person's rows in that company and returns capture paths for the server to delete from storage; the account itself is deleted only if it belongs to no other company and is not a super admin. The audit log keeps the record. Projects with logged time cannot be deleted, only archived, so reports keep their history.

## D-038 · Full URLs are never collected
Activity is stored as app names and website domains (the schema rejects `/`, `?` and `#` in domains). Reports export time per person per app and per domain. The desktop app does not read browser URLs: there is no reliable cross-platform way to do it without a browser extension, and domains are enough for productivity categories.

## D-039 · The employee assistant returns, scoped to one person (supersedes D-016)
`/me/assistant` answers questions about the signed-in person's own hours, breaks, projects, leave and capture policy. The server builds its context from that person's rows only, through their own session (row-level security applies), so other people's data is never sent to the model and cannot leak through prompt injection. Window titles, capture images and URLs are never included. Provider: any OpenAI-compatible endpoint (`GROQ_API_KEY`, default model `openai/gpt-oss-120b`); 30 questions per hour per person.

## D-040 · Admins choose how a new employee gets access
A generated temporary password (default), a password the admin sets (optionally forced to change), or an emailed invite link. Invites use a `token_hash` link to `/auth/confirm` (template in `supabase/templates/invite.html`), valid for 24 hours.

## D-041 · Demo activity is adopted before a demo reset
Rows created by demo users inside demo companies (a sales rep clocking in during a demo) are tagged with the seed batch by `adopt_demo_activity` before the purge. Rows of real people still block it.

## D-042 · Repository layout
Specs live in `docs/specs/`, design references in `docs/design/`. The retired Electron app was removed from the tree (it stays in git history before `release/v1`).

## D-043 · Time is tracked from the desktop app only, and only for employees
The web dashboard shows an employee their day but has no clock. A trigger on `time_entries` refuses `source = 'web'`, and refuses tracking for admins, who manage the company. Promoting someone to admin stops a running clock. Attendance, live board, coverage and reports count employees only; each role has one area per company (`/app` or `/me`).

## D-044 · Employees are not told when an admin opens a capture
Employees still see the policy, every capture and the fact that admins can see them. Individual views are kept in the company’s audit log with a reason, for the company to review. `notify_on_admin_view` stays in the table for old policy versions and is no longer offered.

## D-045 · Meetings carry a link, they do not host the call
A meeting has a time, people and an https link (Google Meet by default). Writes go through `save_meeting` / `cancel_meeting`; attendees read theirs through `my_meetings`. Moving or cancelling a meeting marks it as new again for everyone, and the web app listens on `meeting_attendees` to tell people at once, five minutes before, and at the start.
