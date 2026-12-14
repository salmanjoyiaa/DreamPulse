-- Storage, realtime and reference data.

-- ---------------------------------------------------------------------------
-- Private captures bucket. Paths: {company_id}/{user_id}/{yyyy-mm-dd}/{uuid}.webp
--   * employees upload to and read their own folder only;
--   * admins never read objects directly: the server reveals a capture through
--     dreampulse.reveal_capture() (audited, reason required) and then signs a
--     short-lived URL with the service role.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('captures', 'captures', false, 5242880, array['image/webp', 'image/png', 'image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists captures_owner_read on storage.objects;
create policy captures_owner_read on storage.objects for select to authenticated
  using (
    bucket_id = 'captures'
    and (storage.foldername(name))[2] = auth.uid()::text
    and dreampulse_private.is_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists captures_owner_insert on storage.objects;
create policy captures_owner_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'captures'
    and (storage.foldername(name))[2] = auth.uid()::text
    and dreampulse_private.is_member(((storage.foldername(name))[1])::uuid)
    and exists (
      select 1 from dreampulse.devices d
      where d.user_id = auth.uid() and d.company_id = ((storage.foldername(name))[1])::uuid and d.status = 'active'
    )
  );

-- No update or delete policies: objects are immutable for users; retention and approved
-- delete requests remove them with the service role.

-- ---------------------------------------------------------------------------
-- Realtime: live status for the admin roster (RLS applies to postgres_changes).
-- ---------------------------------------------------------------------------
do $$ begin
  alter publication supabase_realtime add table dreampulse.live_status;
exception when duplicate_object then null; when undefined_object then null; end $$;
alter table dreampulse.live_status replica identity full;

-- ---------------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------------
insert into dreampulse.plans (id, name, price_per_seat_cents, summary, features, sort_order) values
  ('basic', 'Basic', 400, 'Attendance, breaks, leave',
   array['attendance', 'breaks', 'leave', 'basic_reports'], 1),
  ('pro', 'Pro', 900, '+ shifts, projects, screenshots',
   array['attendance', 'breaks', 'leave', 'basic_reports', 'shifts', 'projects', 'screenshots', 'activity', 'approvals', 'advanced_reports'], 2),
  ('enterprise', 'Enterprise', 1500, '+ SSO, audit export, API',
   array['attendance', 'breaks', 'leave', 'basic_reports', 'shifts', 'projects', 'screenshots', 'activity', 'approvals', 'advanced_reports', 'sso', 'audit_export', 'api'], 3)
on conflict (id) do update set name = excluded.name, price_per_seat_cents = excluded.price_per_seat_cents,
  summary = excluded.summary, features = excluded.features, sort_order = excluded.sort_order;

insert into dreampulse.jobs (id, description, schedule) values
  ('capture_retention', 'Deletes expired captures and their storage objects', 'Every hour'),
  ('attendance_rollup', 'Closes yesterday''s attendance days and flags missing clock-outs', 'Daily at 03:00 company time'),
  ('stale_devices', 'Marks devices with no heartbeat for 5 minutes as stale', 'Every 5 minutes')
on conflict (id) do update set description = excluded.description, schedule = excluded.schedule;

-- Nightly rollup used by the attendance_rollup job (service role).
create or replace function dreampulse.run_attendance_rollup()
returns int language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0;
begin
  for r in
    select distinct m.company_id, m.user_id from dreampulse.memberships m
    join dreampulse.companies c on c.id = m.company_id
    where m.status = 'active' and c.status = 'active'
  loop
    perform dreampulse_private.recompute_day(r.company_id, r.user_id,
      dreampulse_private.local_date(r.company_id, now()) - 1);
    n := n + 1;
  end loop;
  update dreampulse.jobs set last_run_at = now(), last_status = 'ok', last_error = null, attempts = 0,
    next_run_at = date_trunc('day', now()) + interval '1 day 3 hours'
  where id = 'attendance_rollup';
  return n;
end $$;
revoke all on function dreampulse.run_attendance_rollup() from public, anon, authenticated;
grant execute on function dreampulse.run_attendance_rollup() to service_role;

-- Tell PostgREST about the new schema objects.
notify pgrst, 'reload schema';
