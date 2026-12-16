# DreamPulse

Transparent workforce time tracking for teams that run on trust. Attendance, project time, leave and approvals in one system, with a desktop tracker that employees can see and understand.

- **Visible by design.** Employees see their own timeline, activity and captures. A "What is collected" page shows the active policy.
- **Humans in the loop.** Activity is a signal, not a score. No rankings, no automatic discipline. Corrections need approval, and the audit log cannot be edited.
- **Bounded collection.** Captures happen only inside the work window, skip private windows, and are deleted after at most 7 days.

## What is in the repo

| Path | What it is |
|---|---|
| `apps/web` | Next.js 16 app: marketing site, employee area `/me`, company admin `/app`, platform console `/platform` |
| `apps/desktop` | Tauri 2 desktop tracker for Windows, macOS and Linux |
| `packages/ui` | Design system (tokens, components, `<Pulse />`, charts) shared by web and desktop |
| `packages/core` | Product rules as pure functions: idle machine, capture decisions, timeline, time zones |
| `packages/config` | Constants and the validated environment contract |
| `packages/db` | Generated database types and helpers |
| `supabase` | Migrations, row-level security, functions, pgTAP tests |
| `scripts` | Installer, seed system, type generation, security probe |
| `e2e` | Playwright end-to-end, accessibility, security and visual tests |
| `docs` | Architecture, deployment, test plan, decisions, QA report; `docs/specs` product spec, `docs/design` design references |

## What each role can do

| Role | Highlights |
|---|---|
| Employee (`/me`) | Clock in, breaks and projects in the desktop app. On the web: live activity monitor, own captures, most used apps and sites, personal report, meetings, timesheet, leave and correction requests, the AI assistant (own data only) |
| Company admin (`/app`) | Live board, people (create with a temporary password, a chosen password or an email invite; edit, deactivate, delete), teams, shifts, projects (create, edit, archive, delete), meetings with a Google Meet link, attendance, approvals with a history of decisions, apps and websites, captures with logged reasons, policies, devices, reports and CSV exports, audit log |
| Super admin (`/platform`) | Companies (create, suspend, plan and seats), per-company feature switches, company admins, super admins, policy approvals, platform settings (sales email, installer links), health, jobs, storage, audit, demo data |

## Quick start (local)

Requirements: Node.js 22+, pnpm (`corepack enable`), Git, Docker running.

```bash
pnpm install
pnpm dreampulse:install        # starts Supabase, writes env files, migrates, creates a super admin, offers demo data
pnpm dev                       # http://localhost:3000
```

The installer is idempotent; run it again at any time. `--yes` accepts defaults, `--dry-run` changes nothing, `--remote` targets a hosted Supabase project. The header of [scripts/install/cli.ts](scripts/install/cli.ts) lists the variables it reads for unattended installs.

### Demo data

```bash
pnpm seed            # Dream Stays (47 people) plus 11 more companies, 4 weeks of history
pnpm seed:status
pnpm seed:delete     # removes every seeded row, file and account; real data is untouched
```

Demo logins (password `DreamPulse-demo-2026`, or `SEED_PASSWORD`):

| Role | Email |
|---|---|
| Super admin | reza.malik@dreamstays.example |
| Company owner (admin) | aisha.khan@dreamstays.example |
| Employee | daniel.reyes@dreamstays.example |

Employees can also sign in with `dream-stays / daniel.reyes`. Seed data is a snapshot of "now": live statuses age after about an hour, so reload it before a demo (Platform → Demo data → Reload). Seeding is refused when `APP_ENV=production` unless `ALLOW_SEED=true`.

### Desktop app

```bash
cp apps/desktop/.env.example apps/desktop/.env.local   # the installer writes this for you
pnpm --filter @dreampulse/desktop dev                   # UI in a browser at :1420 (no native features)
pnpm --filter @dreampulse/desktop tauri dev             # the real app (needs Rust and the Tauri prerequisites)
```

Installers are built by CI on a `v*` tag; see [docs/DEPLOY.md](docs/DEPLOY.md#desktop-releases).

## Common commands

| Command | Does |
|---|---|
| `pnpm dev` | Web app with hot reload |
| `pnpm typecheck` / `pnpm test` | All packages |
| `pnpm --filter @dreampulse/web lint` | ESLint (React Compiler rules on) |
| `pnpm db:test` | pgTAP: row-level security, audit log, workflows, seed |
| `pnpm e2e` | Playwright: every area, axe, security headers, database isolation |
| `pnpm db:types` | Regenerate `packages/db/src/database.types.ts` |
| `pnpm security:probe` | Local only: tries ~40 forbidden reads and writes as a demo employee |
| `pnpm db:bundle` | One SQL file of all migrations, for the hosted SQL editor |

## Documentation

- [Architecture](docs/ARCHITECTURE.md): how the pieces fit, data model, security model
- [Deploy](docs/DEPLOY.md): Supabase, Vercel, cron, desktop releases, secrets
- [Test plan](docs/TEST_PLAN.md) and [QA report](docs/QA_REPORT.md)
- [Decisions](docs/DECISIONS.md): every choice that was not obvious, and why
