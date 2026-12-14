# QA report

Status of DreamPulse v1 against `TEST_PLAN.md`, 15 December 2026. Local stack: Supabase CLI 2.122, Next 16.5 dev server, Chromium (Playwright 1.57), seed loaded the same day.

## Summary

| Suite | Result |
|---|---|
| TypeScript strict, all 8 packages | pass |
| ESLint (web, React Compiler rules) | pass, 0 warnings |
| Unit tests (core 15, config 3, desktop 4) | pass |
| pgTAP (4 files, 78 assertions) | pass |
| Playwright (setup + chromium + mobile) | 47 passed, 2 skipped, on the last full run before the lint refactor; see "Open" for the re-run |
| axe on marketing, login, `/me`, `/app`, `/platform` | no serious or critical violations after fixes |
| Installer | `--dry-run` changes nothing (checksums of env files equal); `--yes` twice: second run reports everything complete |
| Desktop engine (browser mode, real backend) | sign-in by `company / username`, break and resume by keyboard, clock state synced, offline break replayed with its original timestamp |
| Desktop native layer (`cargo check`) | **not yet run to completion**, see "Open" |

## Defects found and fixed in this pass

| Severity | Defect | Fix |
|---|---|---|
| Critical | Creating a company always failed with "company code is taken", and the form showed every code as taken. `company_slug_available()` checks `is_super_admin()`, which is false for the service-role client the action used. | Server-side check queries the table directly after the action's own super-admin check. Found by the platform E2E test. |
| High | Faint text (#6b6561) at 3.4:1 on dark backgrounds across sidebars, footers, hints and placeholders. | Token raised to #8a837d (5:1). D-031. |
| Medium | Logo links and the account menu had accessible names that did not include their visible text (WCAG 2.5.3). | Names now come from visible content. |
| Medium | "Most teams" badge: white on orange at 3.0:1. | Dark text on the badge. |
| Medium | 34 lint errors: effects that set state, clock reads in client render, components created during render. | Rewritten with derived state, a shared `useNow()` store and a module-level component. |
| Low | Desktop: key hint unreadable on the primary button. | `Kbd onPrimary` style. |
| Process | During the installer test, local-mode settings were appended to `apps/web/.env.local`, which points at the hosted project (`APP_ENV=development` there would bypass the production seed guard). | The four lines were removed the same minute, and the installer now writes local settings to `.env.development.local` and refuses to edit a file that names another Supabase host (D-033). |

## Verified by hand

- Every marketing page at 1512 px: matches `DreamPulse-4-homepage.png` structure and copy; real product screenshots in place of mock-ups.
- All 16 `/app` pages as Aisha and all 13 `/platform` pages as Reza: render without errors; overview, companies, people, attendance, policies and projects compared with designs 01–10.
- Cron routes: `health`, `rollup`, `retention` succeed with the secret, return 401 without it or with a wrong one.
- CSV export: unauthenticated request redirects to login; signed-in admin gets `text/csv` with a byte-order mark and formula-safe cells.
- Seed delete then reload: counts return to the same values; real companies untouched.
- Desktop tracker layout matches `DreamPulse-3-desktop-tracker.png` (project list, giant timer, project card, Pause / Take a break / Clock out with P and B, pulse timeline with hour axis and goal marker, automatic-break card, shift goal ring, capture card, sync bar).

## Added after the first pass (15 December, evening)

Feature switches per company, platform settings (sales email, installer links), super-admin management, adding company admins, permanent deletion of people and projects, apps and websites CSV exports, members-only installer pages, "Contact us" pricing, logo splash and route loaders, favicon and web manifest. Typecheck and lint pass; E2E tests were written for each (`marketing`, `admin`, `platform`, `employee` specs). The new migration `20261215000100_admin_controls.sql` has not yet been applied locally because Docker is down; CI applies it on a fresh stack and runs the tests.

## Verification run, 16 December (local stack, production build)

| Suite | Result |
|---|---|
| Typecheck, all packages | pass |
| ESLint (web) | pass, 0 warnings |
| Unit tests (core 15, web 13, config 3, desktop 4) | 35 pass |
| pgTAP (5 files) | 100/100 pass |
| Playwright (setup, chromium, mobile) incl. assistant, admin, platform flows | 63 pass, 1 skipped (mobile-only test in the desktop project) |
| `cargo check` of the desktop native layer (Linux container) | pass |
| `pnpm security:probe` (~40 forbidden actions as an employee) | all refused |
| Desktop sign-in endpoint | foreign origins get no CORS grant; 9th wrong password for one identifier returns 429; injection-style input gets the generic error |

Found and fixed in this run: an open redirect through control characters in `next` (`/\t/evil.example`), the assistant page crashing in current Chromium (an effect returned the Promise from `scrollIntoView`), `platform_settings` not forcing RLS, demo reset blocked by demo users' own activity, and the desktop app signing people out when started offline.

## Open

1. **Docker Desktop stopped responding** while `cargo check` compiled the Tauri crate in a Linux container (likely memory). Until it is restarted, the local Supabase stack is down, so the final Playwright re-run after the lint refactor and the containerised `cargo check` could not complete. CI runs both (`e2e` and `desktop-native` jobs); the first CI run is the gate for the native layer, which has not yet been compiled anywhere.
2. **Not automated yet** (checked by hand or not at all): forgot-password email, session expiry, leave and correction approval round trips, policy draft → approval → acknowledgement in the browser, device approve/revoke clicks, people invite/edit/deactivate, PDF export (only CSV exists), widths 768 and 1920.
3. **Visual baselines** are created on the first CI run (Linux) and uploaded as an artifact; commit them to make the visual job a real gate.
4. **White on brand orange** on primary buttons measures 3.0:1 (AA needs 4.5:1 for normal text, 3:1 for large). Buttons use 14–15 px semibold, so this is a known AA gap kept for brand reasons (D-031).
5. **Desktop website domains** are not collected (needs a browser extension). App names are.
6. **Unsigned installers** until Apple and Windows certificates and the updater key are configured (DEPLOY.md §4).
7. Production database migration and Vercel deploy have not been run from here; they need the project's credentials (DEPLOY.md §1–2).
