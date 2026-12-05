-- =============================================================================
-- DreamPulse — SINGLE ENTRY for Supabase SQL Editor
-- Paste/run this file OR run the two files in order:
--   1) full_bootstrap.sql
--   2) seed_25_headcount.sql
--
-- This entry file is intentionally a pointer + safety note.
-- The full DDL lives in full_bootstrap.sql (already applied on linked project).
-- The 25-user seed lives in seed_25_headcount.sql (already applied).
--
-- If you are on a NEW empty Supabase project, open and run those two files
-- completely in the SQL Editor (in order). Do not run this pointer alone.
-- =============================================================================

-- Quick health check (safe to run anytime):
select
  (select count(*) from dreampulse.organizations) as orgs,
  (select count(*) from dreampulse.organization_memberships) as members,
  (select count(*) from dreampulse.realtime_pulses) as pulses,
  (select count(*) from dreampulse.member_live_status) as live_rows;
