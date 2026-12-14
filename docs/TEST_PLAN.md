# Test plan

## Scope

Web app (marketing, `/me`, `/app`, `/platform`, account), the database (schema, row-level security, functions, jobs), the desktop tracker (TypeScript engine and native layer), the installer and the seed system. Out of scope: Supabase and Vercel platform internals, email delivery, OS-level installer behaviour beyond "it installs and starts".

## Risks, highest first

| # | Risk | Impact | Where it is tested |
|---|---|---|---|
| R1 | One company reads another company's data | Breach | pgTAP `01_rls_isolation`; Playwright `security.spec` (live API as employee and admin) |
| R2 | An admin sees a capture without leaving a trace | Trust, legal | pgTAP `02_audit_log`; `admin.spec` (reason required); `reveal_capture` writes audit before returning a path |
| R3 | Captures outside the work window, on break or in private windows | Privacy | `packages/core` `decideCapture` unit tests; `record_capture` server checks (`not_working`, `invalid_time`, path ownership) |
| R4 | Captures kept longer than the policy | Legal | retention job (files then rows), pgTAP workflows; Platform → Jobs history |
| R5 | Time lost or double-counted offline | Payroll | desktop `tracker.test.ts`; offline replay check (break taken offline lands with its original timestamp); `transition()` rejects out-of-order events |
| R6 | Audit log edited or deleted | Accountability | pgTAP `02_audit_log` (update, delete, truncate refused) |
| R7 | Demo data touches real data, or deleting it leaves rows behind | Data loss | pgTAP `04_policy_and_seed`; seed delete scoped by `seed_batch_id` |
| R8 | Privilege escalation through role routing | Breach | `auth.spec` role routing; layouts re-check with `requireArea` |
| R9 | Credential stuffing | Account takeover | rate limits (per IP and identifier), one generic error; `auth.spec` |
| R10 | Policy made more intrusive without review | Trust | policy workflow (draft → pending → platform approval → acknowledgement), pgTAP `04` |
| R11 | Inaccessible UI | Exclusion, legal | axe (WCAG 2.1 A/AA, serious and critical fail the build) on marketing, login, `/me`, `/app`, `/platform` |
| R12 | Broken release pipeline | Users stuck on old desktop builds | `cargo check` in CI; release workflow on tag |

## Test levels

| Level | Tool | Location | Runs in CI |
|---|---|---|---|
| Unit | Vitest | `packages/core`, `packages/config`, `apps/desktop` | `quality` job |
| Database | pgTAP | `supabase/tests/*.test.sql` | `database` job |
| End to end | Playwright (Chromium desktop, Pixel 7 for marketing) | `e2e/tests/*.spec.ts` | `e2e` job |
| Accessibility | axe-core in Playwright | `expectAccessible()` in each area spec | `e2e` job |
| Security | Playwright + supabase-js against the real API | `e2e/tests/security.spec.ts` | `e2e` job |
| Visual | Playwright screenshots | `e2e/tests/visual.spec.ts` | `e2e` job |
| Native | `cargo check` | `apps/desktop/src-tauri` | `desktop-native` job |
| Static | ESLint (React Compiler rules), TypeScript strict | all packages | `quality` job |

## Matrix: role × area × state

✓ covered by an automated test · ○ checked by hand and recorded in the QA report · – not applicable

| Area | Signed out | Employee | Admin | Super admin | Empty | Error | Offline |
|---|---|---|---|---|---|---|---|
| Marketing pages | ✓ render, axe, links, 404 | – | – | – | – | ✓ 404 | – |
| Demo form | ✓ validation, submit, honeypot, rate limit | – | – | – | – | ✓ field errors | – |
| Login | ✓ generic error, redirect | ✓ | ✓ | ✓ | – | ✓ | – |
| `/me` (9 pages) | ✓ redirect to login | ✓ render, axe | ✓ (own) | – | ○ new hire | ○ | – |
| `/app` (16 pages) | ✓ redirect | ✓ refused | ✓ render, axe, search, capture reason, CSV | – | ○ empty company | ○ | – |
| `/platform` (13 pages) | ✓ redirect | ✓ refused | ✓ refused | ✓ render, axe, slug check, seed confirm | ○ | ○ | – |
| Database API | ✓ anon reads nothing | ✓ own rows only, no audit writes | ✓ own company only | ○ | – | – | – |
| Cron routes | ✓ 401 without or with wrong secret | – | – | ○ run from Jobs | – | – | – |
| Desktop tracker | ○ sign-in | ○ clock in, break (B), resume, pause (P), clock out, switch project | – | – | ○ no projects | ○ refused event shown | ○ queue + replay |

## Data

The seed is the test fixture: Dream Stays (47 people, 6 projects, 7 shifts, policies, leave, captures) plus 11 companies at different plans and states (onboarding, suspended-capable, pending policy). Fixed logins are in the README. pgTAP tests create their own fixture company inside a transaction and roll back. The E2E demo-form test writes one `demo_requests` row per run (company `E2E Testing Ltd`).

## Widths

Marketing: 1440 (desktop project) and 412 (Pixel 7). Signed-in areas: 1440 and 1512 by hand; the shells collapse to a drawer below 1024.

## Entry and exit criteria

**Entry:** local stack up, migrations applied, seed loaded no more than an hour ago (live statuses age).

**Exit:** all CI jobs green; no serious or critical axe violations; pgTAP 100%; every route in the spec reachable and role-protected; open defects are listed in `QA_REPORT.md` with severity and owner.
