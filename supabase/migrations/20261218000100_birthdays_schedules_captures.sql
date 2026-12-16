-- Birthdays, personal timetables, and screenshots for the whole clocked-in day.
--
-- 1. Date of birth on the profile, asked once at onboarding. Colleagues only ever see the day and
--    month of the next birthday, never the year.
-- 2. Personal timetables: an admin can give one employee their own hours (a shift owned by that
--    person) instead of a shared shift.
-- 3. Screenshots are taken from clock-in to clock-out, breaks included, as the onboarding notice says.

-- ===========================================================================
-- 1. Date of birth and birthdays
-- ===========================================================================
alter table dreampulse.profiles
  add column if not exists date_of_birth date
  check (date_of_birth is null or date_of_birth between date '1900-01-01' and date '2100-01-01');

create or replace function dreampulse_private.check_birth_date(p date)
returns void language plpgsql stable set search_path = '' as $$
begin
  if p is not null and (p < date '1900-01-01' or p > (current_date - interval '14 years')::date) then
    perform dreampulse_private.fail('invalid_birth_date', 'Enter a real date of birth.');
  end if;
end $$;

drop function if exists dreampulse.complete_onboarding(text, text, text);
create or replace function dreampulse.complete_onboarding(p_full_name text, p_phone text, p_avatar_path text default null,
                                                          p_date_of_birth date default null)
returns dreampulse.profiles language plpgsql security definer set search_path = '' as $$
declare v dreampulse.profiles;
begin
  if auth.uid() is null then perform dreampulse_private.fail('forbidden', 'Sign in again.'); end if;
  if length(trim(coalesce(p_full_name, ''))) < 2 then perform dreampulse_private.fail('invalid_name', 'Enter your full name.'); end if;
  if p_phone is not null and p_phone !~ '^\+[1-9][0-9]{6,14}$' then
    perform dreampulse_private.fail('invalid_phone', 'Enter the number with its country code.');
  end if;
  if p_avatar_path is not null and split_part(p_avatar_path, '/', 1) <> auth.uid()::text then
    perform dreampulse_private.fail('invalid_avatar', 'Upload your own photo.');
  end if;
  perform dreampulse_private.check_birth_date(p_date_of_birth);
  update dreampulse.profiles set full_name = trim(p_full_name), phone = p_phone,
    avatar_path = coalesce(p_avatar_path, avatar_path), date_of_birth = coalesce(p_date_of_birth, date_of_birth),
    onboarded_at = coalesce(onboarded_at, now()), updated_at = now()
  where id = auth.uid() returning * into v;
  return v;
end $$;
revoke all on function dreampulse.complete_onboarding(text, text, text, date) from public, anon;
grant execute on function dreampulse.complete_onboarding(text, text, text, date) to authenticated;

create or replace function dreampulse.set_my_birthday(p_date date)
returns date language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then perform dreampulse_private.fail('forbidden', 'Sign in again.'); end if;
  if p_date is null then perform dreampulse_private.fail('invalid_birth_date', 'Enter your date of birth.'); end if;
  perform dreampulse_private.check_birth_date(p_date);
  update dreampulse.profiles set date_of_birth = p_date, updated_at = now() where id = auth.uid();
  return p_date;
end $$;
revoke all on function dreampulse.set_my_birthday(date) from public, anon;
grant execute on function dreampulse.set_my_birthday(date) to authenticated;

-- Next birthdays in the company's time zone, within p_days (0 = today only). Members only.
-- Returns the date of the next birthday, never the date of birth or the age.
create or replace function dreampulse.upcoming_birthdays(p_company uuid, p_days int default 7)
returns table (user_id uuid, full_name text, avatar_path text, role text, next_birthday date, days_away int)
language sql stable security definer set search_path = '' as $$
  with t as (select dreampulse_private.local_date(p_company, now()) as today),
  base as (
    select m.user_id, p.full_name, p.avatar_path, m.role, p.date_of_birth as dob, t.today,
           (p.date_of_birth + make_interval(years => extract(year from t.today)::int - extract(year from p.date_of_birth)::int))::date as this_year
    from dreampulse.memberships m
    join dreampulse.profiles p on p.id = m.user_id
    cross join t
    where m.company_id = p_company and m.status = 'active' and p.date_of_birth is not null
      and (dreampulse_private.is_member(p_company) or dreampulse_private.is_super_admin())
  ),
  nxt as (
    select *, case when this_year >= today then this_year
                   else (dob + make_interval(years => extract(year from today)::int + 1 - extract(year from dob)::int))::date end as next_day
    from base
  )
  select user_id, full_name, avatar_path, role, next_day, (next_day - today)::int
  from nxt
  where next_day - today <= greatest(0, least(coalesce(p_days, 7), 60))
  order by next_day, full_name;
$$;
revoke all on function dreampulse.upcoming_birthdays(uuid, int) from public, anon;
grant execute on function dreampulse.upcoming_birthdays(uuid, int) to authenticated;

-- Who birthday wishes come from: the company owner, else its longest-serving admin.
create or replace function dreampulse.company_sender(p_company uuid)
returns text language sql stable security definer set search_path = '' as $$
  select p.full_name from dreampulse.memberships m join dreampulse.profiles p on p.id = m.user_id
  where m.company_id = p_company and m.role = 'admin' and m.status = 'active' and dreampulse_private.is_member(p_company)
  order by m.is_owner desc, m.joined_at limit 1;
$$;
revoke all on function dreampulse.company_sender(uuid) from public, anon;
grant execute on function dreampulse.company_sender(uuid) to authenticated;

-- ===========================================================================
-- 2. Personal timetables
-- ===========================================================================
alter table dreampulse.shifts add column if not exists personal_for uuid references dreampulse.profiles(id) on delete cascade;
create unique index if not exists shifts_personal_idx on dreampulse.shifts (company_id, personal_for) where personal_for is not null;

-- ===========================================================================
-- 3. Screenshots from clock-in to clock-out, breaks included
-- ===========================================================================
create or replace function dreampulse.record_capture(
  p_company uuid, p_device uuid, p_captured_at timestamptz, p_storage_path text, p_skipped_reason text,
  p_app_name text default null, p_domain text default null, p_width int default null, p_height int default null,
  p_bytes int default null
) returns dreampulse.captures language plpgsql security definer set search_path = '' as $$
declare
  v_policy dreampulse.capture_policies := dreampulse_private.active_policy(p_company);
  v_open dreampulse.time_entries;
  v dreampulse.captures;
  v_day_start timestamptz;
begin
  perform dreampulse_private.require_member(p_company);
  if v_policy.id is null or not v_policy.screenshots_enabled or not dreampulse_private.has_feature(p_company, 'screenshots') then
    perform dreampulse_private.fail('capture_off', 'Screenshots are off for your company.');
  end if;
  if not exists (select 1 from dreampulse.memberships where company_id = p_company and user_id = auth.uid() and monitoring_consent_at is not null) then
    perform dreampulse_private.fail('consent_required', 'Accept the tracking notice on the web first.');
  end if;
  if not exists (select 1 from dreampulse.devices where id = p_device and user_id = auth.uid() and status = 'active') then
    perform dreampulse_private.fail('device_not_active', 'Only approved devices can upload captures.');
  end if;
  if p_captured_at > now() + interval '1 minute' or p_captured_at < now() - interval '24 hours' then
    perform dreampulse_private.fail('invalid_time', 'Capture time is outside the allowed window.');
  end if;
  -- Any entry between clock-in and clock-out counts (work, break, automatic break or pause).
  select * into v_open from dreampulse.time_entries
  where user_id = auth.uid() and company_id = p_company
    and started_at <= p_captured_at and coalesce(ended_at, now()) >= p_captured_at
  order by (kind = 'work') desc, started_at desc
  limit 1;
  if p_storage_path is not null then
    if p_skipped_reason is not null then
      perform dreampulse_private.fail('invalid_capture', 'A capture is either uploaded or skipped.');
    end if;
    if split_part(p_storage_path, '/', 1) <> p_company::text or split_part(p_storage_path, '/', 2) <> auth.uid()::text then
      perform dreampulse_private.fail('invalid_path', 'Capture path must be inside your own folder.');
    end if;
    if v_open.id is null then
      perform dreampulse_private.fail('not_working', 'Captures are only taken while you are clocked in.');
    end if;
  elsif p_skipped_reason is null then
    perform dreampulse_private.fail('invalid_capture', 'A skipped capture needs a reason.');
  end if;

  v_day_start := (dreampulse_private.local_date(p_company, p_captured_at)::timestamp) at time zone dreampulse_private.company_tz(p_company);
  insert into dreampulse.captures (company_id, user_id, device_id, project_id, policy_id, captured_at, slot, storage_path,
                                   skipped_reason, app_name, domain, width, height, bytes, expires_at)
  values (p_company, auth.uid(), p_device, case when v_open.kind = 'work' then v_open.project_id end, v_policy.id, p_captured_at,
          floor(extract(epoch from p_captured_at - v_day_start) / (v_policy.capture_interval_minutes * 60))::int + 1,
          p_storage_path, p_skipped_reason, left(p_app_name, 120),
          lower(nullif(split_part(regexp_replace(coalesce(p_domain, ''), '^[a-z]+://', ''), '/', 1), '')),
          p_width, p_height, p_bytes, p_captured_at + make_interval(days => v_policy.retention_days))
  returning * into v;
  return v;
end $$;

-- Screenshots follow clock-in and clock-out, and website domains are listed with apps.
update dreampulse.capture_policies set work_window_only = true, track_websites = true where status in ('active', 'draft');
alter table dreampulse.capture_policies alter column track_websites set default true;

-- New screenshots refresh the dashboards that show them (row security still applies).
do $$ begin
  alter publication supabase_realtime add table dreampulse.captures;
exception when duplicate_object or undefined_object then null;
end $$;

notify pgrst, 'reload schema';
