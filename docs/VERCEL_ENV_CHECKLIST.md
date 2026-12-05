# Vercel Environment Checklist

Set these variables for `apps/web`:

- `NEXT_PUBLIC_SUPABASE_URL` = `https://fstfmanriqszzwoybabn.supabase.co`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` = (Dashboard → Settings → API → anon / publishable)
- `SUPABASE_SERVICE_ROLE_KEY` = (Dashboard → Settings → API → service_role — server only)
- `GROQ_API_KEY` = (from `groqapi.txt`)
- `PULSE_SIGNING_KEY` = long random string

Marketing lives in `apps/web` (no separate marketing app). Legacy note — ignore `apps/marketing`. Set these only if you still have an old marketing project:

- None required for MVP (static rendering only)

Deployment order:

1. Run SQL in editor: `supabase/full_bootstrap.sql` then `supabase/seed_25_headcount.sql` (see `docs/SUPABASE_SQL_EDITOR.md`).
2. Expose schema `dreampulse` in Supabase API settings.
3. Add Auth redirect URLs for `/auth/callback`.
4. Deploy `apps/web` on Vercel (root directory `apps/web`) and set all web env vars.
5. Deploy `apps/marketing` as a separate Vercel project (root `apps/marketing`).
6. Verify `/login`, `/admin`, `/api/pulse`, `/api/chat`, `/dashboard`.
