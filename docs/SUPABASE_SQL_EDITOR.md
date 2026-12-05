# DreamPulse — run in Supabase SQL Editor

## Important

DreamPulse uses an isolated schema: `dreampulse`.

It was designed so it does **not** overwrite existing `public` tables (property/clinic apps).

Project used in this workspace: `https://fstfmanriqszzwoybabn.supabase.co`

## Run these files (in order)

1. `supabase/full_bootstrap.sql` — schema, RLS, RPCs, org, projects, permissions  
2. `supabase/seed_25_headcount.sql` — 25 auth users + memberships + live pulses  

(Already applied to the linked project via migration tools. Re-run only on a fresh project.)

## After SQL

1. Supabase Dashboard → **Project Settings → API → Exposed schemas** → add `dreampulse`  
2. Auth → URL configuration → redirect allow-list:
   - `http://localhost:3000/auth/callback`
   - your Vercel URL + `/auth/callback`
3. Paste **service role** key into `apps/web/.env.local` as `SUPABASE_SERVICE_ROLE_KEY` (server only; never commit)

## Demo logins (password)

Password for all seeded users: `DreamPulse!2026`

| Email | Role |
|-------|------|
| aisha.khan@dreamstays.demo | superadmin |
| omar.hassan@dreamstays.demo | admin |
| noah.bennett@dreamstays.demo | manager |
| amara.okafor@dreamstays.demo | employee |

25 total: 1 superadmin · 2 admin · 3 manager · 19 employee

## Magic link

Supported on `/login`. Confirm email provider is enabled in Auth settings.
