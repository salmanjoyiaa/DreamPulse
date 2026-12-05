# DreamPulse Local E2E

1. Run `supabase/full_bootstrap.sql` in your Supabase project SQL editor.
2. Set keys in `.env.local` from `.env.example`.
3. Start web app: `npm --prefix apps/web run dev`.
4. Open `/platform`, `/admin`, `/dashboard`, `/chat`.
5. Confirm pulse cards, table hover states, and loading skeleton in chat.
6. Call `/api/pulse` and verify realtime payload shape.
7. Ask chat: `verified hours today` and confirm deterministic read-only response.
8. Marketing pages are served by the web app (`/` , `/pricing`, `/faq`, `/security`).
9. Validate hero pulse line and section flow against benchmark.
10. (Optional) Desktop shell: `npm --prefix apps/desktop install` then `npm --prefix apps/desktop start`.
