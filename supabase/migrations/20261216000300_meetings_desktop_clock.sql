-- Meetings, desktop-only time tracking, and admins outside of time tracking.

-- ===========================================================================
-- Admins manage the company; their own time is not tracked.
-- ===========================================================================
create or replace function dreampulse_private.is_tracked(p_company uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from dreampulse.memberships
    where company_id = p_company and user_id = p_user and role = 'employee'
  );
$$;
revoke all on function dreampulse_private.is_tracked(uuid, uuid) from public, anon;
grant execute on function dreampulse_private.is_tracked(uuid, uuid) to authenticated, service_role;

-- Every clock, break and pause passes through transition(), which inserts here. People clock in
-- from the desktop app; corrections ('correction') and system repairs ('system') stay possible.
create or replace function dreampulse_private.time_entries_source_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    return new; -- migrations, seeds and scheduled jobs
  end if;
  if new.source = 'web' then
    perform dreampulse_private.fail('desktop_only', 'Clock in from the DreamPulse desktop app.');
  end if;
  if new.source = 'desktop' and not dreampulse_private.is_tracked(new.company_id, new.user_id) then
    perform dreampulse_private.fail('not_tracked', 'Admins do not clock in. Open your dashboard on the web to manage your company.');
  end if;
  return new;
end $$;
drop trigger if exists time_entries_source_guard on dreampulse.time_entries;
create trigger time_entries_source_guard before insert on dreampulse.time_entries
  for each row execute function dreampulse_private.time_entries_source_guard();

-- Stops a running clock, for example when someone becomes an admin.
create or replace function dreampulse_private.stop_tracking(p_company uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update dreampulse.breaks set ended_at = now()
    where company_id = p_company and user_id = p_user and ended_at is null;
  update dreampulse.time_entries set ended_at = now()
    where company_id = p_company and user_id = p_user and ended_at is null;
  delete from dreampulse.live_status where company_id = p_company and user_id = p_user;
end $$;
revoke all on function dreampulse_private.stop_tracking(uuid, uuid) from public, anon, authenticated;

create or replace function dreampulse_private.memberships_promoted()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.role = 'admin' and old.role is distinct from 'admin' then
    perform dreampulse_private.stop_tracking(new.company_id, new.user_id);
  end if;
  return null;
end $$;
drop trigger if exists memberships_promoted on dreampulse.memberships;
create trigger memberships_promoted after update of role on dreampulse.memberships
  for each row execute function dreampulse_private.memberships_promoted();

-- Close anything an admin left running before this rule existed.
do $$
declare r record;
begin
  for r in select company_id, user_id from dreampulse.memberships where role = 'admin' loop
    perform dreampulse_private.stop_tracking(r.company_id, r.user_id);
  end loop;
end $$;

-- Reports count the people whose time is tracked.
create or replace function dreampulse.attendance_summary(p_company uuid, p_from date, p_to date)
returns table (user_id uuid, days_worked bigint, work_seconds bigint, break_seconds bigint, idle_seconds bigint,
               goal_seconds bigint, late_days bigint, late_minutes bigint, missing_clock_outs bigint, leave_days bigint, absent_days bigint)
language sql stable security invoker set search_path = '' as $$
  select a.user_id,
         count(*) filter (where a.first_in is not null),
         sum(a.work_seconds)::bigint, sum(a.break_seconds)::bigint, sum(a.idle_seconds)::bigint, sum(a.goal_seconds)::bigint,
         count(*) filter (where a.late_minutes > 0), sum(a.late_minutes)::bigint,
         count(*) filter (where a.status = 'missing_clock_out'),
         count(*) filter (where a.status = 'leave'), count(*) filter (where a.status = 'absent')
  from dreampulse.attendance_days a
  join dreampulse.memberships m on m.company_id = a.company_id and m.user_id = a.user_id and m.role = 'employee'
  where a.company_id = p_company and a.work_date between p_from and p_to
  group by a.user_id
$$;

create or replace function dreampulse.attendance_daily(p_company uuid, p_from date, p_to date)
returns table (work_date date, work_seconds bigint, goal_seconds bigint, people bigint, late bigint, on_leave bigint)
language sql stable security invoker set search_path = '' as $$
  select a.work_date, sum(a.work_seconds)::bigint, sum(a.goal_seconds)::bigint,
         count(*) filter (where a.first_in is not null), count(*) filter (where a.late_minutes > 0),
         count(*) filter (where a.status = 'leave')
  from dreampulse.attendance_days a
  join dreampulse.memberships m on m.company_id = a.company_id and m.user_id = a.user_id and m.role = 'employee'
  where a.company_id = p_company and a.work_date between p_from and p_to
  group by a.work_date order by a.work_date
$$;

-- ===========================================================================
-- Meetings
-- ===========================================================================
create table if not exists dreampulse.meetings (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  title text not null check (length(trim(title)) between 2 and 120),
  agenda text not null default '' check (length(agenda) <= 1000),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  join_url text not null check (join_url ~ '^https://[^[:space:]]+$' and length(join_url) <= 500),
  status text not null default 'scheduled' check (status in ('scheduled', 'cancelled')),
  created_by uuid references dreampulse.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index if not exists meetings_company_starts_idx on dreampulse.meetings (company_id, starts_at);

create table if not exists dreampulse.meeting_attendees (
  meeting_id uuid not null references dreampulse.meetings(id) on delete cascade,
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  user_id uuid not null references dreampulse.profiles(id) on delete cascade,
  notified_at timestamptz not null default now(), -- last time something worth telling them changed
  seen_at timestamptz,
  joined_at timestamptz,
  primary key (meeting_id, user_id)
);
create index if not exists meeting_attendees_user_idx on dreampulse.meeting_attendees (company_id, user_id);

alter table dreampulse.meetings enable row level security;
alter table dreampulse.meetings force row level security;
alter table dreampulse.meeting_attendees enable row level security;
alter table dreampulse.meeting_attendees force row level security;

create or replace function dreampulse_private.is_attendee(p_meeting uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from dreampulse.meeting_attendees a
    join dreampulse.memberships m on m.company_id = a.company_id and m.user_id = a.user_id and m.status = 'active'
    where a.meeting_id = p_meeting and a.user_id = auth.uid()
  );
$$;
revoke all on function dreampulse_private.is_attendee(uuid) from public, anon;
grant execute on function dreampulse_private.is_attendee(uuid) to authenticated, service_role;

drop policy if exists meetings_read on dreampulse.meetings;
create policy meetings_read on dreampulse.meetings for select to authenticated
  using (dreampulse_private.is_admin(company_id) or dreampulse_private.is_attendee(id));
drop policy if exists meeting_attendees_read on dreampulse.meeting_attendees;
create policy meeting_attendees_read on dreampulse.meeting_attendees for select to authenticated
  using (dreampulse_private.is_admin(company_id) or (user_id = auth.uid() and dreampulse_private.is_member(company_id)));

revoke all on dreampulse.meetings, dreampulse.meeting_attendees from public, anon, authenticated;
grant select on dreampulse.meetings, dreampulse.meeting_attendees to authenticated;
grant all on dreampulse.meetings, dreampulse.meeting_attendees to service_role;

-- Creates (p_id null) or updates a meeting and its attendees. Returns the meeting id.
create or replace function dreampulse.save_meeting(
  p_company uuid, p_title text, p_starts_at timestamptz, p_minutes int, p_join_url text,
  p_attendees uuid[], p_agenda text default '', p_id uuid default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_old dreampulse.meetings;
  v_id uuid := p_id;
  v_ends timestamptz;
  v_people uuid[];
  v_changed boolean := false;
begin
  perform dreampulse_private.require_admin(p_company);
  if length(trim(coalesce(p_title, ''))) not between 2 and 120 then
    perform dreampulse_private.fail('invalid_title', 'Give the meeting a title.');
  end if;
  if p_starts_at is null or p_minutes is null or p_minutes not between 5 and 720 then
    perform dreampulse_private.fail('invalid_time', 'A meeting lasts between 5 minutes and 12 hours.');
  end if;
  if coalesce(p_join_url, '') !~ '^https://[^[:space:]]+$' or length(p_join_url) > 500 then
    perform dreampulse_private.fail('invalid_link', 'Paste the full meeting link. It starts with https://');
  end if;
  v_ends := p_starts_at + make_interval(mins => p_minutes);

  select coalesce(array_agg(distinct x), '{}') into v_people from unnest(p_attendees) x where x is not null;
  if cardinality(v_people) = 0 then
    perform dreampulse_private.fail('no_attendees', 'Add at least one person.');
  end if;
  if cardinality(v_people) > 500 then
    perform dreampulse_private.fail('too_many', 'A meeting can have up to 500 people.');
  end if;
  if exists (
    select 1 from unnest(v_people) x
    where not exists (select 1 from dreampulse.memberships m where m.company_id = p_company and m.user_id = x and m.status = 'active')
  ) then
    perform dreampulse_private.fail('not_member', 'Someone you picked is no longer active in your company.');
  end if;

  if p_id is null then
    if v_ends <= now() then
      perform dreampulse_private.fail('in_past', 'Pick a time in the future.');
    end if;
    insert into dreampulse.meetings (company_id, title, agenda, starts_at, ends_at, join_url, created_by)
    values (p_company, trim(p_title), trim(coalesce(p_agenda, '')), p_starts_at, v_ends, p_join_url, auth.uid())
    returning id into v_id;
  else
    select * into v_old from dreampulse.meetings where id = p_id and company_id = p_company for update;
    if v_old.id is null then
      perform dreampulse_private.fail('not_found', 'That meeting no longer exists.');
    end if;
    if v_old.status = 'cancelled' then
      perform dreampulse_private.fail('cancelled', 'This meeting was cancelled. Create a new one.');
    end if;
    if v_ends <= now() then
      perform dreampulse_private.fail('in_past', 'Pick a time in the future.');
    end if;
    v_changed := (v_old.starts_at, v_old.ends_at, v_old.join_url) is distinct from (p_starts_at, v_ends, p_join_url);
    update dreampulse.meetings set title = trim(p_title), agenda = trim(coalesce(p_agenda, '')), starts_at = p_starts_at,
      ends_at = v_ends, join_url = p_join_url, updated_at = now() where id = p_id;
    delete from dreampulse.meeting_attendees where meeting_id = p_id and user_id <> all (v_people);
    if v_changed then
      update dreampulse.meeting_attendees set notified_at = now(), seen_at = null where meeting_id = p_id;
    end if;
  end if;

  insert into dreampulse.meeting_attendees (meeting_id, company_id, user_id)
  select v_id, p_company, x from unnest(v_people) x
  on conflict (meeting_id, user_id) do nothing;

  perform dreampulse_private.audit(p_company, case when p_id is null then 'meeting.create' else 'meeting.update' end,
    'meeting', v_id::text, null, null, jsonb_build_object('title', trim(p_title), 'starts_at', p_starts_at, 'people', cardinality(v_people)));
  return v_id;
end $$;

create or replace function dreampulse.cancel_meeting(p_meeting uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v dreampulse.meetings;
begin
  select * into v from dreampulse.meetings where id = p_meeting for update;
  if v.id is null or not dreampulse_private.is_admin(v.company_id) then
    perform dreampulse_private.fail('not_found', 'That meeting no longer exists.');
  end if;
  if v.status = 'cancelled' then return; end if;
  if v.ends_at <= now() then
    perform dreampulse_private.fail('ended', 'This meeting is already over.');
  end if;
  update dreampulse.meetings set status = 'cancelled', updated_at = now() where id = p_meeting;
  update dreampulse.meeting_attendees set notified_at = now(), seen_at = null where meeting_id = p_meeting;
  perform dreampulse_private.audit(v.company_id, 'meeting.cancel', 'meeting', p_meeting::text, null, null, jsonb_build_object('title', v.title));
end $$;

-- The caller's own meetings, with the organiser and who else is coming.
create or replace function dreampulse.my_meetings(p_company uuid, p_from timestamptz default now() - interval '1 day', p_to timestamptz default null)
returns table (id uuid, title text, agenda text, starts_at timestamptz, ends_at timestamptz, join_url text, status text,
               organizer text, people text[], notified_at timestamptz, seen_at timestamptz, joined_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.id, m.title, m.agenda, m.starts_at, m.ends_at, case when m.status = 'scheduled' then m.join_url end, m.status,
         o.full_name,
         (select array_agg(p.full_name order by p.full_name) from dreampulse.meeting_attendees x
            join dreampulse.profiles p on p.id = x.user_id where x.meeting_id = m.id),
         a.notified_at, a.seen_at, a.joined_at
  from dreampulse.meeting_attendees a
  join dreampulse.meetings m on m.id = a.meeting_id
  left join dreampulse.profiles o on o.id = m.created_by
  where a.user_id = auth.uid() and a.company_id = p_company and dreampulse_private.is_member(p_company)
    and m.ends_at >= p_from and (p_to is null or m.starts_at < p_to)
  order by m.starts_at
  limit 200;
$$;

-- Clears the "new meeting" notifications of the caller.
create or replace function dreampulse.mark_meetings_seen(p_company uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform dreampulse_private.require_member(p_company);
  update dreampulse.meeting_attendees set seen_at = now()
    where company_id = p_company and user_id = auth.uid() and seen_at is null;
end $$;

-- Records that the caller opened the meeting link.
create or replace function dreampulse.join_meeting(p_meeting uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v dreampulse.meetings;
begin
  if not dreampulse_private.is_attendee(p_meeting) then
    perform dreampulse_private.fail('not_found', 'You are not on this meeting.');
  end if;
  select * into v from dreampulse.meetings where id = p_meeting;
  if v.status = 'cancelled' then
    perform dreampulse_private.fail('cancelled', 'This meeting was cancelled.');
  end if;
  update dreampulse.meeting_attendees set joined_at = coalesce(joined_at, now()), seen_at = coalesce(seen_at, now())
    where meeting_id = p_meeting and user_id = auth.uid();
  return v.join_url;
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'dreampulse.save_meeting(uuid, text, timestamptz, int, text, uuid[], text, uuid)',
    'dreampulse.cancel_meeting(uuid)', 'dreampulse.my_meetings(uuid, timestamptz, timestamptz)',
    'dreampulse.mark_meetings_seen(uuid)', 'dreampulse.join_meeting(uuid)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;

-- Employees hear about a new, moved or cancelled meeting straight away.
do $$ begin
  alter publication supabase_realtime add table dreampulse.meeting_attendees;
exception when duplicate_object then null; when undefined_object then null; end $$;
alter table dreampulse.meeting_attendees replica identity full;

notify pgrst, 'reload schema';
