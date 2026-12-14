# Security policy

## Reporting a vulnerability

Please report vulnerabilities privately through the website's demo form with the topic **Security report** (`/demo?topic=security`), or through GitHub's private vulnerability reporting on this repository. Do not open a public issue. We acknowledge reports within two working days.

## How DreamPulse is protected

- **Tenant isolation in the database.** Row-level security is forced on every table; writes go through `SECURITY DEFINER` functions that check membership and role. Tested by pgTAP (`supabase/tests`) and Playwright against the live API (`e2e/tests/security.spec.ts`).
- **Least privilege.** The service role key is server-only and never reaches a browser bundle; CI checks the build.
- **Audit trail.** The audit log cannot be updated or deleted. Capture views, deletions, exports, policy and feature changes are logged with the actor and reason.
- **Authentication.** Rate-limited sign-in (per IP and per identifier), one generic error message, optional enforced TOTP for admins, required for platform staff in production.
- **Web hardening.** Strict CSP with `frame-ancestors 'none'`, HSTS, `nosniff`, safe same-origin redirects only, CSV formula-injection protection.
- **Assistant.** It receives only the signed-in person's own records, loaded through their own row-level-secured session, so no prompt can make it reveal anyone else's data.

## Checking it yourself (local stack only)

```bash
pnpm db:test          # database policies and functions (pgTAP)
pnpm e2e              # includes security and assistant abuse tests
pnpm security:probe   # signs in as a demo employee and tries ~40 forbidden reads and writes
```
