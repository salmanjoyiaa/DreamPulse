-- =============================================================================
-- DreamPulse — SINGLE ENTRY for Supabase SQL Editor
-- Run these files in order on a new project:
--   1) full_bootstrap.sql
--   2) seed_25_headcount.sql
--   3) seed_demo_ops_realism.sql  (attendance, activity apps/sites, shifts, projects)
--
-- This entry file is intentionally a pointer + safety note.
-- =============================================================================

-- Quick health check (safe to run anytime):
select
  (select count(*) from dreampulse.organizations) as orgs,
  (select count(*) from dreampulse.organization_memberships) as members,
  (select count(*) from dreampulse.realtime_pulses) as pulses,
  (select count(*) from dreampulse.member_live_status) as live_rows,
  (select count(*) from dreampulse.activity_buckets) as activity_buckets,
  (select count(*) from dreampulse.attendance_sessions) as sessions;
