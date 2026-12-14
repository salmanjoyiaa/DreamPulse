-- DreamPulse v1 schema reset.
--
-- The pre-v1 schema lived in `dreampulse` with different table names and
-- several RLS gaps (anonymous access to dp_live_board, tenant-wide screenshot
-- reads in storage). This migration keeps that data but moves it out of the
-- API's reach by renaming the schema to `dreampulse_legacy`, then removes the
-- public wrapper functions and storage policies that exposed it.
-- Nothing is dropped: an operator can inspect or export dreampulse_legacy and
-- drop it when satisfied.

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'dreampulse' and table_name = 'organizations'
  ) then
    if exists (select 1 from pg_namespace where nspname = 'dreampulse_legacy') then
      raise exception 'dreampulse_legacy already exists; resolve manually before migrating';
    end if;
    execute 'alter schema dreampulse rename to dreampulse_legacy';
    execute 'revoke all on schema dreampulse_legacy from anon, authenticated';
  end if;
end $$;

drop function if exists public.dp_live_board();
drop function if exists public.dp_push_pulse(uuid, text, text, integer, uuid);
drop function if exists public.dp_clock_in(uuid, uuid);
drop function if exists public.dp_transition_attendance(uuid, text, uuid);

drop policy if exists screenshots_storage_select on storage.objects;
drop policy if exists screenshots_storage_insert on storage.objects;
drop policy if exists screenshots_storage_service on storage.objects;

do $$ begin
  alter publication supabase_realtime drop table dreampulse_legacy.realtime_pulses;
exception when others then null; end $$;
do $$ begin
  alter publication supabase_realtime drop table dreampulse_legacy.member_live_status;
exception when others then null; end $$;
