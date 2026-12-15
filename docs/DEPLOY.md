# Deploy

Production is one Supabase project plus one Vercel project, deployed by GitHub Actions from `main`. Desktop installers are built on a version tag. Every secret below lives in GitHub (Settings → Secrets and variables → Actions) or Vercel, never in the repo.

## 1. Supabase

### New project

1. Create a project in the region you sell in (EU customers: Frankfurt).
2. **Authentication → Providers → Email:** enabled, "Allow new users to sign up" **off** (accounts are created by admins and invites), "Confirm email" on.
3. **Authentication → URL configuration:** Site URL `https://your-domain`, redirect URLs `https://your-domain/auth/callback`.
4. **Authentication → Multi-factor:** TOTP enabled.
5. **Authentication → Email templates → Invite user:** paste `supabase/templates/invite.html` (subject "You have been invited to DreamPulse"), and set the email OTP expiry to 86400 seconds. Configure a custom SMTP server so invites are not limited to Supabase's test sender.
6. Apply the schema, either:
   - **CLI (preferred):** `supabase link --project-ref <ref>` then `supabase db push --include-all`, or
   - **SQL editor:** run `pnpm db:bundle` and paste `supabase/bundle/dreampulse.sql`, then `supabase migration repair --status applied <versions printed at the top of the file>`.
7. Create the first super admin: `pnpm super-admin`. It uses the hosted project in `apps/web/.env.local`, shows which one before it changes anything, and asks for the email and a password you choose. In production the first sign-in asks for an authenticator app.

### Upgrading the pre-v1 project

The first migration renames the old `dreampulse` schema to `dreampulse_legacy` (nothing is dropped) and removes the public functions and storage policies that exposed it. The old migration files are no longer in the repo, so tell the CLI they are retired before pushing:

```bash
supabase migration repair --status reverted 20251205000000 20251205120000 20251205210000 \
  20251205220000 20251206180000 20251206190000 20251206200000
supabase db push --include-all
```

Take a backup first (Database → Backups). After you have checked the new schema, export what you need from `dreampulse_legacy` and drop it.

## 2. Vercel

1. Import the repository. **Root directory:** `apps/web`. Framework: Next.js. Install command: `pnpm install --frozen-lockfile` (Vercel detects pnpm from `packageManager`).
2. Environment variables (Production, and Preview pointing at a staging project):

| Variable | Value |
|---|---|
| `APP_ENV` | `production` (Preview: `staging`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Anon / publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key (mark Sensitive) |
| `NEXT_PUBLIC_SITE_URL` | `https://your-domain` |
| `NEXT_PUBLIC_DESKTOP_RELEASES_URL` | `https://github.com/<owner>/<repo>/releases/latest` |
| `CRON_SECRET` | `openssl rand -hex 24` (mark Sensitive) |
| `SEED_PASSWORD` | Only where demo data is allowed |
| `ALLOW_SEED` | `false` in production (set `true` only for a sales sandbox) |
| `GROQ_API_KEY` | Optional. Enables the employee assistant (mark Sensitive) |
| `ASSISTANT_MODEL` | Optional. Default `openai/gpt-oss-120b` |

3. Cron jobs come from `apps/web/vercel.json` (`retention` hourly, `rollup` hourly, `health` every 10 minutes). Schedules more frequent than daily need the Pro plan; on Hobby, change them to daily or trigger them from Platform → Jobs. Vercel sends `Authorization: Bearer $CRON_SECRET` automatically.
4. The app validates its environment at start-up and fails with a list of what is wrong.

## 3. GitHub Actions

| Workflow | Trigger | Does |
|---|---|---|
| `ci.yml` | pull request (and called by deploy) | lint, typecheck, unit tests, web and desktop builds, pgTAP on a local Supabase stack, Playwright E2E + axe + security + visual, `cargo check` of the desktop native layer |
| `deploy.yml` | push to `main` | runs CI, then `supabase db push`, then `vercel pull` → `vercel build --prod` → `vercel deploy --prebuilt --prod` |
| `deploy.yml` | pull request | preview deploy, URL posted as a PR comment |
| `release-desktop.yml` | tag `v*` | builds installers on macOS (Apple silicon and Intel), Windows and Linux; draft GitHub release with the updater manifest |
| `seed-reset.yml` | manual, typed confirmation | deletes and reloads demo data on **staging** only |

Steps whose secrets are missing are skipped, not failed, so forks and new repositories stay green.

### Secrets and variables

| Name | Kind | Used by |
|---|---|---|
| `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | secret | deploy (from `vercel link`, `.vercel/project.json`) |
| `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`, `SUPABASE_DB_PASSWORD` | secret | deploy (migrations) |
| `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY`, `STAGING_SUPABASE_SERVICE_ROLE_KEY`, `STAGING_SEED_PASSWORD` | secret, `staging` environment | seed-reset |
| `PRODUCTION_SUPABASE_URL` | secret | seed-reset (refuses to run against it) |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_WEB_URL` | variable | release-desktop (baked into the app; public values) |
| `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | secret | release-desktop (signs updates) |
| `TAURI_UPDATER_PUBKEY` | variable | release-desktop (embedded so the app trusts only your updates) |
| `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY`, `APPLE_ID`, `APPLE_PASSWORD`, `APPLE_TEAM_ID` | secret | release-desktop (macOS signing and notarization) |

Protect the `production` and `staging` environments with required reviewers if more than one person can push to `main`.

## 4. Desktop releases

1. Generate the updater key once: `pnpm --filter @dreampulse/desktop tauri signer generate -w ~/.tauri/dreampulse.key`. Store the private key and its password as secrets and the public key as `TAURI_UPDATER_PUBKEY`.
2. Set the `VITE_*` variables to the production Supabase project and web URL.
3. Bump `version` in `apps/desktop/package.json`, `apps/desktop/src-tauri/tauri.conf.json` and `Cargo.toml`, then tag: `git tag v1.0.5 && git push --tags`.
   To build without a tag, run the workflow by hand (Actions → Release desktop → Run workflow).
4. The workflow creates one **draft** release with `.dmg`, `.msi`/`.exe`, `.AppImage`/`.deb` and `latest.json`. Check it, then publish: the download buttons in every dashboard appear within ten minutes of publishing, and say "not published yet" until then. Linux needs Ubuntu 24.04, Debian 13 or Fedora 40 and newer. Installed apps find the update within six hours and ask before restarting.

`VITE_WEB_URL` is fixed at build time. If the site is unreachable, people can still sign in with their email, but not with `company / username`; if the address changes, build a new version.

Without Apple secrets the macOS build is unsigned (Gatekeeper warns); without the updater key the release has no `latest.json`, so installed apps do not auto-update. Windows code signing needs an EV or OV certificate configured in `tauri.conf.json` (`bundle.windows.certificateThumbprint` or a signing command); until then SmartScreen shows a warning.

## 5. After every production deploy

- Platform → Infrastructure: all components healthy.
- Platform → Jobs: retention, rollup and health ran in the last hour.
- `curl -I https://your-domain` shows `content-security-policy`, `strict-transport-security`, `x-frame-options: DENY`.
- Sign in as a test employee on the desktop app; the device appears under the company's Devices, waiting for approval.

## Rollback

- **Web:** Vercel → Deployments → previous deployment → Promote to production.
- **Database:** migrations are additive; restore from the automatic backup only for data loss. Write a new forward migration for schema fixes.
- **Desktop:** publish a new version with the fix; the updater never downgrades.
