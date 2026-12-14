# Architecture

```
            ┌───────────────────────────┐        ┌───────────────────────────┐
            │  Desktop tracker (Tauri)  │        │  Browser                  │
            │  React UI + Rust layer    │        │  marketing, /me, /app,    │
            │  SQLite offline queue     │        │  /platform                │
            └──────┬──────────────┬─────┘        └─────────────┬─────────────┘
     sign-in only  │              │ RPCs, storage (user JWT)   │ HTTPS
                   ▼              ▼                            ▼
   ┌────────────────────────┐   ┌──────────────────────────────────────────────┐
   │ Next.js on Vercel      │──▶│ Supabase                                     │
   │ server components,     │   │ Postgres: dreampulse schema, RLS on every    │
   │ server actions, routes,│   │ table, SECURITY DEFINER functions for writes │
   │ cron (service role)    │   │ Storage: private `captures` bucket           │
   └────────────────────────┘   │ Auth: email + password, TOTP for admins      │
                                │ Realtime: live_status changes                │
                                └──────────────────────────────────────────────┘
```

## Principles

1. **The database enforces the rules.** Every table has row-level security (RLS). Writes that carry business rules go through `SECURITY DEFINER` functions that check membership and role, validate input, write the audit row and raise `P0001` with a machine code in `hint`. The web app and desktop app are clients of those functions; neither can bypass them.
2. **One set of product rules.** Idle thresholds, capture decisions, private-window patterns, timelines and time-zone maths live in `packages/core` as pure, tested functions used by both the web and desktop apps.
3. **The service role is server-only.** It is used for cron jobs, signed capture links, exports, provisioning and seeding, and always after an explicit role check in the server action or route.

## Web app (`apps/web`)

Next.js 16 App Router, React 19, TypeScript strict, Tailwind v4.

| Area | Who | Guard |
|---|---|---|
| `/`, `/pricing`, `/security`, `/what-we-collect`, `/download`, `/demo`, `/blog`, `/legal/*` | Everyone | none (static) |
| `/login`, `/forgot-password`, `/reset-password` | Signed out | rate limited |
| `/me/*` | Any member | `requireArea("me")` |
| `/app/*` | Company admins | `requireArea("app")` |
| `/platform/*` | Super admins | `requireArea("platform")` |
| `/account/*` | Any signed-in user | session |

- `src/proxy.ts` (Next 16's replacement for middleware) refreshes the session on protected paths and bounces obviously wrong roles early using JWT claims. Public pages never call Supabase. Layouts re-check everything against the database.
- `src/lib/session.ts` resolves the user, memberships and role. Suspended or archived companies are closed: members are sent to `/no-access`.
- Server actions live in `src/lib/actions/*`. Each validates input with zod, calls the database and returns `{ ok, data | error, fieldErrors }` through `act()`.
- Aggregations that could exceed PostgREST's 1,000-row cap run as SQL functions (`attendance_summary`, `attendance_daily`, `activity_summary`, `project_hours`, `platform_*`).
- Route handlers: `/api/export/[kind]` (CSV, paginated, audited), `/api/cron/[job]` (Bearer `CRON_SECRET`, constant-time compare), `/api/desktop/session` (desktop sign-in), `/api/platform/companies` (CSV).
- Security headers (CSP with `frame-ancestors 'none'`, HSTS, `nosniff`, `DENY`, referrer and permissions policies) are set in `next.config.ts`.

## Desktop tracker (`apps/desktop`)

Tauri 2. The Rust layer (`src-tauri/src/lib.rs`) is deliberately small: it reports system idle time (`user-idle`), the focused app and window title (`active-win-pos-rs`), takes a JPEG screen capture (`xcap` + `image`), and owns the tray icon. Plugins: SQL (SQLite), OS, updater, process, single instance, autostart.

Everything else is TypeScript (`src/lib/tracker.ts`):

- **Optimistic, ordered, offline-safe.** Each action (clock in, break, pause, resume, switch project, clock out) is applied to local state at once, then written to a SQLite queue with its real timestamp and device id. The queue drains in order. Network failures keep the event; a permanent refusal (for example older than the server's 24-hour window) drops it, shows why, and lets the server's record win. After the queue drains, state is reconciled from the server.
- **Idle.** Polled every 5 s and fed to `nextIdleState` from `packages/core`: warning at the policy's threshold (default 4:00), automatic break at 5:00 (back-dated only if the policy says so), automatic resume on input.
- **Activity.** Active seconds per minute and app-name time per hour are batched each minute through the queue. Window titles never leave the device; private windows are excluded.
- **Captures.** Only when the policy enables them, the device is approved, the person is working, inside the shift window, and the focused window is not private. Uploaded to `captures/{company}/{user}/{date}/{uuid}.jpg`, then registered with `record_capture`, which re-checks every rule server-side.
- **Sign-in** goes through `/api/desktop/session` so usernames (`company / username`), rate limits and the generic error match the web login. The session is then held by supabase-js.
- **Visible tracking.** Header chip "Tracking is visible", tray tooltip, policy acknowledgement before first use, and an in-app "What is collected" panel.

## Data model (schema `dreampulse`)

| Group | Tables |
|---|---|
| Tenancy | `companies`, `plans`, `memberships`, `profiles`, `platform_admins`, `invites`, `provisioning_requests` |
| Organisation | `departments`, `teams`, `team_members`, `shifts`, `shift_assignments`, `shift_swaps` |
| Time | `time_entries` (work, break, auto_break, idle), `breaks`, `attendance_days` (rollup), `time_corrections`, `live_status` |
| Leave | `leave_types`, `leave_balances`, `leave_requests`, `holidays` |
| Projects | `projects`, `project_assignments` |
| Devices and activity | `devices`, `device_heartbeats`, `activity_samples`, `app_usage`, `site_usage`, `app_rules` |
| Captures and privacy | `capture_policies` (versioned; draft → pending → active → retired), `policy_acknowledgements`, `captures`, `privacy_requests` |
| Operations | `audit_log` (append-only by trigger), `jobs`, `retention_runs`, `health_checks`, `rate_limits`, `seed_batches`, `demo_requests` |

Private helpers (`is_member`, `is_admin`, `require_member`, `transition`, `recompute_day`, …) live in `dreampulse_private`, which clients cannot call. Every tenant row carries `company_id`; demo rows carry `seed_batch_id`, so `purge_seed_batch` removes exactly the demo data.

### Time

`time_entries` is a gap-free sequence per person: one open entry at most, and `transition()` closes it and opens the next in one statement, rejecting out-of-order or future events. `attendance_days` is recomputed for the affected days on every change and by the hourly rollup job. Lateness and goals come from the shift assigned for that weekday.

### Captures

The bucket is private. An admin sees a frosted tile; viewing needs a reason (at least 8 characters). `reveal_capture` writes the audit row and returns the path; the server then signs a 60-second URL. The employee sees each view and its reason. Retention deletes files first, then rows, in batches of 500; a storage failure leaves rows for the next run.

## Jobs (Vercel Cron → `/api/cron/[job]`)

| Job | Schedule | Does |
|---|---|---|
| `retention` | hourly at :15 | Deletes expired captures (files, then rows), records a retention run |
| `rollup` | hourly at :05 | Recomputes attendance for yesterday and today |
| `health` | every 10 min | Probes database, storage, auth, realtime, jobs and desktop ingest; counts devices whose heartbeats stopped (shown as stale on the live board, never changed silently); prunes old operational rows |

Sub-daily schedules need a Vercel Pro plan. Each job can also be run from Platform → Jobs, which is audited.

## Security model summary

- RLS on every table; tested by pgTAP (`supabase/tests`) and by Playwright against the live API (`e2e/tests/security.spec.ts`).
- Admin MFA can be required per company; only the owner can turn it off.
- Login and public forms are rate limited in Postgres (fixed window, per IP and per identifier) with one generic error.
- Audit log rows cannot be updated or deleted (trigger), and every sensitive action writes one: capture views, deletions, policy changes, approvals, exports, status changes, job runs.
- CSV exports prefix formula characters to prevent spreadsheet injection.
- Policies that switch on captures or reduce privacy need platform approval and employee acknowledgement.
