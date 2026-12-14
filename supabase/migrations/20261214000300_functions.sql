-- DreamPulse business logic.
-- Every function that changes data is SECURITY DEFINER, pins search_path, checks the caller,
-- validates input and, for sensitive actions, writes the audit log.

-- ===========================================================================
-- Internal helpers
-- ===========================================================================
create or replace function dreampulse_private.fail(p_code text, p_message text)
returns void language plpgsql as $$
begin
  raise exception '%', p_message using errcode = 'P0001', hint = p_code;
end $$;

create or replace function dreampulse_private.require_member(p_company uuid)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    perform dreampulse_private.fail('unauthenticated', 'Sign in to continue.');
  end if;
  if not exists (
    select 1 from dreampulse.memberships m join dreampulse.companies c on c.id = m.company_id
    where m.company_id = p_company and m.user_id = auth.uid() and m.status = 'active' and c.status = 'active'
  ) then
    perform dreampulse_private.fail('forbidden', 'You are not an active member of this company.');
  end if;
end $$;

create or replace function dreampulse_private.require_admin(p_company uuid)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not dreampulse_private.is_admin(p_company) then
    perform dreampulse_private.fail('forbidden', 'Only company admins can do this.');
  end if;
end $$;

create or replace function dreampulse_private.require_super_admin()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not dreampulse_private.is_super_admin() then
    perform dreampulse_private.fail('forbidden', 'Only platform super admins can do this.');
  end if;
end $$;

create or replace function dreampulse_private.company_tz(p_company uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select timezone from dreampulse.companies where id = p_company), 'UTC');
$$;

create or replace function dreampulse_private.local_date(p_company uuid, p_at timestamptz)
returns date language sql stable security definer set search_path = '' as $$
  select (p_at at time zone dreampulse_private.company_tz(p_company))::date;
$$;

create or replace function dreampulse_private.active_policy(p_company uuid)
returns dreampulse.capture_policies language sql stable security definer set search_path = '' as $$
  select * from dreampulse.capture_policies where company_id = p_company and status = 'active' limit 1;
$$;

-- Shift in force for a user on a date (null when not scheduled that weekday).
create or replace function dreampulse_private.shift_on(p_company uuid, p_user uuid, p_date date)
returns dreampulse.shifts language sql stable security definer set search_path = '' as $$
  select s.* from dreampulse.shift_assignments a
  join dreampulse.shifts s on s.id = a.shift_id
  where a.company_id = p_company and a.user_id = p_user
    and a.effective_from <= p_date and (a.effective_to is null or a.effective_to >= p_date)
    and s.is_active and extract(dow from p_date)::smallint = any (s.weekdays)
  order by a.effective_from desc
  limit 1;
$$;

create or replace function dreampulse_private.project_allowed(p_company uuid, p_user uuid, p_project uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_project is null or exists (
    select 1 from dreampulse.projects p
    where p.id = p_project and p.company_id = p_company and p.status = 'active'
      and exists (
        select 1 from dreampulse.project_assignments pa
        where pa.project_id = p.id
          and (pa.user_id = p_user
               or pa.team_id in (select team_id from dreampulse.team_members where user_id = p_user))
      )
  );
$$;

-- ===========================================================================
-- Attendance rollup
-- ===========================================================================
create or replace function dreampulse_private.recompute_day(p_company uuid, p_user uuid, p_date date)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_tz text := dreampulse_private.company_tz(p_company);
  v_start timestamptz := (p_date::timestamp) at time zone v_tz;
  v_end timestamptz := ((p_date + 1)::timestamp) at time zone v_tz;
  v_today date := (now() at time zone v_tz)::date;
  v_work int; v_logged int; v_break int; v_idle int;
  v_first timestamptz; v_last timestamptz; v_open boolean;
  v_shift dreampulse.shifts;
  v_sched timestamptz; v_goal int := 27000; v_late int := 0;
  v_on_leave boolean;
  v_status text;
begin
  select
    coalesce(sum(extract(epoch from least(coalesce(e.ended_at, now()), v_end) - greatest(e.started_at, v_start)))
      filter (where e.kind = 'work'), 0)::int,
    coalesce(sum(extract(epoch from least(coalesce(e.ended_at, now()), v_end) - greatest(e.started_at, v_start)))
      filter (where e.kind = 'work' and e.project_id is not null), 0)::int,
    coalesce(sum(extract(epoch from least(coalesce(e.ended_at, now()), v_end) - greatest(e.started_at, v_start)))
      filter (where e.kind in ('break', 'auto_break')), 0)::int,
    coalesce(sum(extract(epoch from least(coalesce(e.ended_at, now()), v_end) - greatest(e.started_at, v_start)))
      filter (where e.kind = 'idle'), 0)::int,
    min(e.started_at) filter (where e.kind = 'work'),
    max(e.ended_at),
    bool_or(e.ended_at is null)
  into v_work, v_logged, v_break, v_idle, v_first, v_last, v_open
  from dreampulse.time_entries e
  where e.company_id = p_company and e.user_id = p_user
    and e.started_at < v_end and coalesce(e.ended_at, now()) > v_start;

  v_shift := dreampulse_private.shift_on(p_company, p_user, p_date);
  if v_shift.id is not null then
    v_sched := (p_date + v_shift.starts_at) at time zone v_tz;
    v_goal := greatest(0, (extract(epoch from (v_shift.ends_at - v_shift.starts_at))::int
                           + case when v_shift.ends_at <= v_shift.starts_at then 86400 else 0 end)
                          - v_shift.break_minutes * 60);
    if v_first is not null and v_first > v_sched + interval '5 minutes' then
      v_late := floor(extract(epoch from v_first - v_sched) / 60)::int;
    end if;
  end if;

  select exists (
    select 1 from dreampulse.leave_requests
    where company_id = p_company and user_id = p_user and status = 'approved'
      and p_date between starts_on and ends_on
  ) into v_on_leave;

  v_status := case
    when coalesce(v_open, false) and p_date >= v_today then 'in_progress'
    when coalesce(v_open, false) then 'missing_clock_out'
    when v_work > 0 then 'complete'
    when v_on_leave then 'leave'
    when v_shift.id is not null and p_date < v_today then 'absent'
    else 'off'
  end;

  if v_status = 'off' and v_work = 0 and v_break = 0 then
    delete from dreampulse.attendance_days where company_id = p_company and user_id = p_user and work_date = p_date;
    return;
  end if;

  insert into dreampulse.attendance_days as d (
    company_id, user_id, work_date, first_in, last_out, work_seconds, logged_seconds, break_seconds,
    idle_seconds, goal_seconds, scheduled_start, late_minutes, status, updated_at, seed_batch_id
  ) values (
    p_company, p_user, p_date, v_first, case when coalesce(v_open, false) then null else v_last end,
    v_work, v_logged, v_break, v_idle, v_goal, v_sched, v_late, v_status, now(),
    (select seed_batch_id from dreampulse.memberships where company_id = p_company and user_id = p_user)
  )
  on conflict (company_id, user_id, work_date) do update set
    first_in = excluded.first_in, last_out = excluded.last_out, work_seconds = excluded.work_seconds,
    logged_seconds = excluded.logged_seconds, break_seconds = excluded.break_seconds,
    idle_seconds = excluded.idle_seconds, goal_seconds = excluded.goal_seconds,
    scheduled_start = excluded.scheduled_start, late_minutes = excluded.late_minutes,
    status = excluded.status, updated_at = now();
end $$;

create or replace function dreampulse_private.recompute_range(p_company uuid, p_user uuid, p_from timestamptz, p_to timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
declare d date;
begin
  for d in
    select generate_series(dreampulse_private.local_date(p_company, p_from),
                           dreampulse_private.local_date(p_company, coalesce(p_to, now())), interval '1 day')::date
  loop
    perform dreampulse_private.recompute_day(p_company, p_user, d);
  end loop;
end $$;

-- Keep attendance_days in step with time_entries (skippable during bulk seeding).
create or replace function dreampulse_private.time_entries_rollup()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(current_setting('dreampulse.skip_rollup', true), '') = 'on' then
    return null;
  end if;
  if tg_op in ('UPDATE', 'DELETE') then
    perform dreampulse_private.recompute_range(old.company_id, old.user_id, old.started_at, old.ended_at);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    perform dreampulse_private.recompute_range(new.company_id, new.user_id, new.started_at, new.ended_at);
  end if;
  return null;
end $$;

create trigger time_entries_rollup after insert or update or delete on dreampulse.time_entries
  for each row execute function dreampulse_private.time_entries_rollup();

-- ===========================================================================
-- Time tracking (employee)
-- ===========================================================================
create or replace function dreampulse_private.transition(
  p_company uuid,
  p_kind text,            -- 'work' | 'break' | 'auto_break' | 'idle' | null (clock out)
  p_project uuid,
  p_at timestamptz,
  p_device uuid,
  p_source text,
  p_break_kind text default null
) returns dreampulse.time_entries
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_open dreampulse.time_entries;
  v_new dreampulse.time_entries;
  v_status text;
begin
  perform dreampulse_private.require_member(p_company);
  p_at := coalesce(p_at, now());
  if p_at > now() + interval '1 minute' or p_at < now() - interval '24 hours' then
    perform dreampulse_private.fail('invalid_time', 'That time is outside the allowed window (last 24 hours).');
  end if;
  if p_kind is not null and p_kind not in ('work', 'break', 'auto_break', 'idle') then
    perform dreampulse_private.fail('invalid_kind', 'Unknown activity.');
  end if;
  if p_kind = 'work' and not dreampulse_private.project_allowed(p_company, v_user, p_project) then
    perform dreampulse_private.fail('project_not_assigned', 'That project is not assigned to you.');
  end if;
  if p_device is not null and not exists (
    select 1 from dreampulse.devices where id = p_device and user_id = v_user and company_id = p_company and status <> 'revoked'
  ) then
    perform dreampulse_private.fail('device_revoked', 'This device is not enrolled or has been revoked.');
  end if;

  select * into v_open from dreampulse.time_entries
  where user_id = v_user and ended_at is null for update;

  if v_open.id is not null and v_open.company_id <> p_company then
    perform dreampulse_private.fail('open_elsewhere', 'You are clocked in at another company. Clock out there first.');
  end if;
  if v_open.id is null and p_kind is distinct from 'work' then
    perform dreampulse_private.fail('not_clocked_in', 'You are not clocked in.');
  end if;
  if v_open.id is not null and p_at < v_open.started_at then
    perform dreampulse_private.fail('out_of_order', 'This event is older than your current activity.');
  end if;
  if v_open.id is not null and v_open.kind = coalesce(p_kind, '') and v_open.project_id is not distinct from p_project then
    return v_open; -- no change
  end if;

  if v_open.id is not null then
    update dreampulse.time_entries set ended_at = p_at where id = v_open.id returning * into v_open;
    update dreampulse.breaks set ended_at = p_at where time_entry_id = v_open.id and ended_at is null;
  end if;

  if p_kind is not null then
    insert into dreampulse.time_entries (company_id, user_id, project_id, device_id, kind, started_at, source)
    values (p_company, v_user, case when p_kind = 'work' then p_project end, p_device, p_kind, p_at, p_source)
    returning * into v_new;
    if p_kind in ('break', 'auto_break') then
      insert into dreampulse.breaks (company_id, user_id, time_entry_id, kind, started_at)
      values (p_company, v_user, v_new.id, coalesce(p_break_kind, case when p_kind = 'auto_break' then 'auto' else 'manual' end), p_at);
    end if;
  end if;

  v_status := case p_kind when 'work' then 'working' when 'break' then 'on_break'
                          when 'auto_break' then 'auto_break' when 'idle' then 'idle' else 'offline' end;
  insert into dreampulse.live_status (user_id, company_id, status, project_id, device_id, since, last_heartbeat_at)
  values (v_user, p_company, v_status, v_new.project_id, p_device, p_at, now())
  on conflict (company_id, user_id) do update set
    status = excluded.status, project_id = excluded.project_id,
    device_id = coalesce(excluded.device_id, dreampulse.live_status.device_id),
    since = excluded.since, last_heartbeat_at = now();

  return coalesce(v_new, v_open);
end $$;

create or replace function dreampulse.clock_in(p_company uuid, p_project uuid default null, p_device uuid default null,
                                               p_at timestamptz default null, p_source text default 'desktop')
returns dreampulse.time_entries language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from dreampulse.time_entries where user_id = auth.uid() and ended_at is null) then
    perform dreampulse_private.fail('already_clocked_in', 'You are already clocked in.');
  end if;
  return dreampulse_private.transition(p_company, 'work', p_project, p_at, p_device, p_source);
end $$;

create or replace function dreampulse.start_break(p_company uuid, p_auto boolean default false, p_at timestamptz default null,
                                                  p_device uuid default null, p_source text default 'desktop')
returns dreampulse.time_entries language plpgsql security definer set search_path = '' as $$
begin
  return dreampulse_private.transition(p_company, case when p_auto then 'auto_break' else 'break' end,
                                       null, p_at, p_device, p_source);
end $$;

create or replace function dreampulse.pause_tracking(p_company uuid, p_at timestamptz default null,
                                                     p_device uuid default null, p_source text default 'desktop')
returns dreampulse.time_entries language plpgsql security definer set search_path = '' as $$
begin
  return dreampulse_private.transition(p_company, 'idle', null, p_at, p_device, p_source);
end $$;

create or replace function dreampulse.resume_work(p_company uuid, p_project uuid default null, p_at timestamptz default null,
                                                  p_device uuid default null, p_source text default 'desktop')
returns dreampulse.time_entries language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from dreampulse.time_entries where user_id = auth.uid() and ended_at is null) then
    perform dreampulse_private.fail('not_clocked_in', 'You are not clocked in.');
  end if;
  return dreampulse_private.transition(p_company, 'work', p_project, p_at, p_device, p_source);
end $$;

create or replace function dreampulse.clock_out(p_company uuid, p_at timestamptz default null,
                                                p_device uuid default null, p_source text default 'desktop')
returns dreampulse.time_entries language plpgsql security definer set search_path = '' as $$
begin
  return dreampulse_private.transition(p_company, null, null, p_at, p_device, p_source);
end $$;

-- ===========================================================================
-- Devices
-- ===========================================================================
create or replace function dreampulse.enroll_device(p_company uuid, p_name text, p_os text, p_os_version text,
                                                    p_app_version text, p_fingerprint text, p_ownership text default 'company')
returns dreampulse.devices language plpgsql security definer set search_path = '' as $$
declare v dreampulse.devices;
begin
  perform dreampulse_private.require_member(p_company);
  if p_os not in ('macos', 'windows', 'linux') then
    perform dreampulse_private.fail('invalid_os', 'Unsupported operating system.');
  end if;
  if length(coalesce(p_fingerprint, '')) < 16 then
    perform dreampulse_private.fail('invalid_fingerprint', 'Device fingerprint is missing.');
  end if;
  insert into dreampulse.devices (company_id, user_id, name, os, os_version, app_version, fingerprint, ownership, status)
  values (p_company, auth.uid(), left(p_name, 80), p_os, p_os_version, p_app_version, p_fingerprint,
          case when p_ownership = 'personal' then 'personal' else 'company' end, 'pending')
  on conflict (company_id, user_id, fingerprint) do update set
    name = excluded.name, os_version = excluded.os_version, app_version = excluded.app_version
  returning * into v;
  if v.enrolled_at > now() - interval '5 seconds' and v.status = 'pending' then
    perform dreampulse_private.audit(p_company, 'device.enroll', 'device', v.id::text, auth.uid(), null,
                                     jsonb_build_object('name', v.name, 'os', v.os));
  end if;
  return v;
end $$;

create or replace function dreampulse.heartbeat(p_company uuid, p_device uuid, p_queue_depth int default 0,
                                                p_app_version text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_device dreampulse.devices;
  v_policy dreampulse.capture_policies;
  v_status text;
begin
  perform dreampulse_private.require_member(p_company);
  select * into v_device from dreampulse.devices where id = p_device and user_id = auth.uid() and company_id = p_company;
  if v_device.id is null then
    perform dreampulse_private.fail('device_unknown', 'This device is not enrolled.');
  end if;
  update dreampulse.devices set last_heartbeat_at = now(), app_version = coalesce(p_app_version, app_version)
  where id = p_device;
  select coalesce((select status from dreampulse.live_status where company_id = p_company and user_id = auth.uid()), 'offline')
  into v_status;
  insert into dreampulse.device_heartbeats (company_id, device_id, user_id, status, app_version, queue_depth)
  values (p_company, p_device, auth.uid(), v_status, p_app_version, greatest(0, coalesce(p_queue_depth, 0)));
  update dreampulse.live_status set last_heartbeat_at = now() where company_id = p_company and user_id = auth.uid();
  v_policy := dreampulse_private.active_policy(p_company);
  return jsonb_build_object(
    'device_status', v_device.status,
    'live_status', v_status,
    'policy', to_jsonb(v_policy),
    'server_time', now()
  );
end $$;

create or replace function dreampulse.set_device_status(p_device uuid, p_status text)
returns dreampulse.devices language plpgsql security definer set search_path = '' as $$
declare v dreampulse.devices;
begin
  select * into v from dreampulse.devices where id = p_device;
  if v.id is null then perform dreampulse_private.fail('not_found', 'Device not found.'); end if;
  perform dreampulse_private.require_admin(v.company_id);
  if p_status not in ('active', 'revoked') then
    perform dreampulse_private.fail('invalid_status', 'Choose approve or revoke.');
  end if;
  update dreampulse.devices set
    status = p_status,
    approved_at = case when p_status = 'active' then now() else approved_at end,
    revoked_at = case when p_status = 'revoked' then now() else null end
  where id = p_device returning * into v;
  perform dreampulse_private.audit(v.company_id, case when p_status = 'active' then 'device.approve' else 'device.revoke' end,
                                   'device', v.id::text, v.user_id, null, jsonb_build_object('name', v.name));
  return v;
end $$;

-- ===========================================================================
-- Policies
-- ===========================================================================
create or replace function dreampulse.save_policy_draft(p_company uuid, p_settings jsonb)
returns dreampulse.capture_policies language plpgsql security definer set search_path = '' as $$
declare
  v dreampulse.capture_policies;
  v_base dreampulse.capture_policies;
  v_next int;
begin
  perform dreampulse_private.require_admin(p_company);
  select * into v from dreampulse.capture_policies where company_id = p_company and status in ('draft', 'pending_approval');
  if v.status = 'pending_approval' then
    perform dreampulse_private.fail('pending', 'A version is waiting for approval. Withdraw it before editing.');
  end if;
  v_base := coalesce(v, dreampulse_private.active_policy(p_company));
  select coalesce(max(version), 0) + 1 into v_next from dreampulse.capture_policies where company_id = p_company;

  if v.id is null then
    insert into dreampulse.capture_policies (company_id, version, status, created_by)
    values (p_company, v_next, 'draft', auth.uid()) returning * into v;
  end if;

  update dreampulse.capture_policies set
    idle_warning_seconds = coalesce((p_settings->>'idle_warning_seconds')::int, v_base.idle_warning_seconds, 240),
    auto_break_seconds = coalesce((p_settings->>'auto_break_seconds')::int, v_base.auto_break_seconds, 300),
    auto_resume = coalesce((p_settings->>'auto_resume')::boolean, v_base.auto_resume, true),
    backdate_idle = coalesce((p_settings->>'backdate_idle')::boolean, v_base.backdate_idle, false),
    pause_on_lock = coalesce((p_settings->>'pause_on_lock')::boolean, v_base.pause_on_lock, true),
    screenshots_enabled = coalesce((p_settings->>'screenshots_enabled')::boolean, v_base.screenshots_enabled, false),
    capture_interval_minutes = coalesce((p_settings->>'capture_interval_minutes')::int, v_base.capture_interval_minutes, 5),
    retention_days = coalesce((p_settings->>'retention_days')::int, v_base.retention_days, 7),
    blur_by_default = coalesce((p_settings->>'blur_by_default')::boolean, v_base.blur_by_default, true),
    skip_private_windows = coalesce((p_settings->>'skip_private_windows')::boolean, v_base.skip_private_windows, true),
    track_apps = coalesce((p_settings->>'track_apps')::boolean, v_base.track_apps, true),
    track_websites = coalesce((p_settings->>'track_websites')::boolean, v_base.track_websites, true),
    work_window_only = coalesce((p_settings->>'work_window_only')::boolean, v_base.work_window_only, true),
    require_acknowledgement = coalesce((p_settings->>'require_acknowledgement')::boolean, v_base.require_acknowledgement, true),
    notify_on_admin_view = coalesce((p_settings->>'notify_on_admin_view')::boolean, v_base.notify_on_admin_view, true)
  where id = v.id returning * into v;
  return v;
end $$;

create or replace function dreampulse.submit_policy(p_policy uuid)
returns dreampulse.capture_policies language plpgsql security definer set search_path = '' as $$
declare v dreampulse.capture_policies;
begin
  select * into v from dreampulse.capture_policies where id = p_policy;
  if v.id is null then perform dreampulse_private.fail('not_found', 'Policy not found.'); end if;
  perform dreampulse_private.require_admin(v.company_id);
  if v.status <> 'draft' then perform dreampulse_private.fail('invalid_state', 'Only drafts can be published.'); end if;
  update dreampulse.capture_policies set status = 'pending_approval', submitted_at = now()
  where id = p_policy returning * into v;
  perform dreampulse_private.audit(v.company_id, 'policy.submit', 'capture_policy', v.id::text, null, null,
                                   jsonb_build_object('version', v.version));
  return v;
end $$;

create or replace function dreampulse.withdraw_policy(p_policy uuid)
returns dreampulse.capture_policies language plpgsql security definer set search_path = '' as $$
declare v dreampulse.capture_policies;
begin
  select * into v from dreampulse.capture_policies where id = p_policy;
  if v.id is null then perform dreampulse_private.fail('not_found', 'Policy not found.'); end if;
  perform dreampulse_private.require_admin(v.company_id);
  if v.status <> 'pending_approval' then perform dreampulse_private.fail('invalid_state', 'Only pending versions can be withdrawn.'); end if;
  update dreampulse.capture_policies set status = 'draft', submitted_at = null where id = p_policy returning * into v;
  perform dreampulse_private.audit(v.company_id, 'policy.withdraw', 'capture_policy', v.id::text, null, null,
                                   jsonb_build_object('version', v.version));
  return v;
end $$;

-- Super admins approve capture policies (screenshots are the most sensitive setting on the platform).
create or replace function dreampulse.review_policy(p_policy uuid, p_approve boolean, p_note text default null)
returns dreampulse.capture_policies language plpgsql security definer set search_path = '' as $$
declare v dreampulse.capture_policies;
begin
  perform dreampulse_private.require_super_admin();
  select * into v from dreampulse.capture_policies where id = p_policy for update;
  if v.id is null then perform dreampulse_private.fail('not_found', 'Policy not found.'); end if;
  if v.status <> 'pending_approval' then perform dreampulse_private.fail('invalid_state', 'This version is not waiting for approval.'); end if;
  if p_approve then
    update dreampulse.capture_policies set status = 'retired' where company_id = v.company_id and status = 'active';
    update dreampulse.capture_policies set status = 'active', approved_by = auth.uid(), approved_at = now(),
      activated_at = now(), review_note = p_note
    where id = p_policy returning * into v;
  else
    update dreampulse.capture_policies set status = 'rejected', approved_by = auth.uid(), approved_at = now(), review_note = p_note
    where id = p_policy returning * into v;
  end if;
  perform dreampulse_private.audit(v.company_id, case when p_approve then 'policy.approve' else 'policy.reject' end,
                                   'capture_policy', v.id::text, null, p_note, jsonb_build_object('version', v.version));
  return v;
end $$;

create or replace function dreampulse.acknowledge_policy(p_policy uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v dreampulse.capture_policies;
begin
  select * into v from dreampulse.capture_policies where id = p_policy and status = 'active';
  if v.id is null then perform dreampulse_private.fail('not_found', 'There is no active policy to acknowledge.'); end if;
  perform dreampulse_private.require_member(v.company_id);
  insert into dreampulse.policy_acknowledgements (company_id, policy_id, user_id)
  values (v.company_id, v.id, auth.uid()) on conflict (policy_id, user_id) do nothing;
  perform dreampulse_private.audit(v.company_id, 'policy.acknowledge', 'capture_policy', v.id::text, auth.uid(), null,
                                   jsonb_build_object('version', v.version));
end $$;

-- ===========================================================================
-- Captures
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
  if v_policy.id is null or not v_policy.screenshots_enabled then
    perform dreampulse_private.fail('capture_off', 'Screenshots are off in the active policy.');
  end if;
  if not exists (select 1 from dreampulse.devices where id = p_device and user_id = auth.uid() and status = 'active') then
    perform dreampulse_private.fail('device_not_active', 'Only approved devices can upload captures.');
  end if;
  if p_captured_at > now() + interval '1 minute' or p_captured_at < now() - interval '24 hours' then
    perform dreampulse_private.fail('invalid_time', 'Capture time is outside the allowed window.');
  end if;
  if p_storage_path is not null then
    if p_skipped_reason is not null then
      perform dreampulse_private.fail('invalid_capture', 'A capture is either uploaded or skipped.');
    end if;
    if split_part(p_storage_path, '/', 1) <> p_company::text or split_part(p_storage_path, '/', 2) <> auth.uid()::text then
      perform dreampulse_private.fail('invalid_path', 'Capture path must be inside your own folder.');
    end if;
    -- Captures are only valid while working, inside the work window.
    select * into v_open from dreampulse.time_entries
    where user_id = auth.uid() and company_id = p_company and kind = 'work'
      and started_at <= p_captured_at and coalesce(ended_at, now()) >= p_captured_at
    limit 1;
    if v_open.id is null then
      perform dreampulse_private.fail('not_working', 'Captures are only taken while you are working.');
    end if;
  elsif p_skipped_reason is null then
    perform dreampulse_private.fail('invalid_capture', 'A skipped capture needs a reason.');
  end if;

  v_day_start := (dreampulse_private.local_date(p_company, p_captured_at)::timestamp) at time zone dreampulse_private.company_tz(p_company);
  insert into dreampulse.captures (company_id, user_id, device_id, project_id, policy_id, captured_at, slot, storage_path,
                                   skipped_reason, app_name, domain, width, height, bytes, expires_at)
  values (p_company, auth.uid(), p_device, v_open.project_id, v_policy.id, p_captured_at,
          floor(extract(epoch from p_captured_at - v_day_start) / (v_policy.capture_interval_minutes * 60))::int + 1,
          p_storage_path, p_skipped_reason, left(p_app_name, 120),
          lower(nullif(split_part(regexp_replace(coalesce(p_domain, ''), '^[a-z]+://', ''), '/', 1), '')),
          p_width, p_height, p_bytes, p_captured_at + make_interval(days => v_policy.retention_days))
  returning * into v;
  return v;
end $$;

-- Admin (or super admin, with a reason) reveals a capture. Every reveal is audited and visible to the employee.
create or replace function dreampulse.reveal_capture(p_capture uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v dreampulse.captures;
  v_super boolean := dreampulse_private.is_super_admin();
begin
  select * into v from dreampulse.captures where id = p_capture;
  if v.id is null or v.deleted_at is not null or v.expires_at <= now() then
    perform dreampulse_private.fail('not_found', 'This capture no longer exists.');
  end if;
  if v.user_id = auth.uid() then
    return jsonb_build_object('storage_path', v.storage_path, 'own', true);
  end if;
  if not (dreampulse_private.is_admin(v.company_id) or v_super) then
    perform dreampulse_private.fail('forbidden', 'You cannot view this capture.');
  end if;
  if length(trim(coalesce(p_reason, ''))) < 8 then
    perform dreampulse_private.fail('reason_required', 'Give a reason of at least 8 characters. It is shown to the employee.');
  end if;
  if v.storage_path is null then
    perform dreampulse_private.fail('skipped', 'This capture was skipped; there is nothing to view.');
  end if;
  perform dreampulse_private.audit(v.company_id, 'capture.view', 'capture', v.id::text, v.user_id, trim(p_reason),
                                   jsonb_build_object('captured_at', v.captured_at, 'as', case when v_super then 'super_admin' else 'admin' end));
  return jsonb_build_object('storage_path', v.storage_path, 'own', false);
end $$;

create or replace function dreampulse.flag_capture(p_capture uuid, p_flag boolean, p_reason text default null)
returns dreampulse.captures language plpgsql security definer set search_path = '' as $$
declare v dreampulse.captures;
begin
  select * into v from dreampulse.captures where id = p_capture;
  if v.id is null then perform dreampulse_private.fail('not_found', 'Capture not found.'); end if;
  perform dreampulse_private.require_admin(v.company_id);
  update dreampulse.captures set flagged = p_flag, flag_reason = case when p_flag then p_reason end,
    flagged_by = case when p_flag then auth.uid() end
  where id = p_capture returning * into v;
  perform dreampulse_private.audit(v.company_id, case when p_flag then 'capture.flag' else 'capture.unflag' end,
                                   'capture', v.id::text, v.user_id, p_reason, '{}'::jsonb);
  return v;
end $$;

-- Marks a capture deleted and returns the storage path for the caller to remove.
create or replace function dreampulse.delete_capture(p_capture uuid, p_reason text)
returns text language plpgsql security definer set search_path = '' as $$
declare v dreampulse.captures;
begin
  select * into v from dreampulse.captures where id = p_capture;
  if v.id is null or v.deleted_at is not null then perform dreampulse_private.fail('not_found', 'Capture not found.'); end if;
  perform dreampulse_private.require_admin(v.company_id);
  if length(trim(coalesce(p_reason, ''))) < 3 then
    perform dreampulse_private.fail('reason_required', 'Give a reason for deleting this capture.');
  end if;
  update dreampulse.captures set deleted_at = now(), delete_reason = p_reason where id = p_capture;
  perform dreampulse_private.audit(v.company_id, 'capture.delete', 'capture', v.id::text, v.user_id, p_reason, '{}'::jsonb);
  return v.storage_path;
end $$;

-- ===========================================================================
-- Requests (employee) and reviews (admin)
-- ===========================================================================
create or replace function dreampulse.request_correction(
  p_company uuid, p_kind text, p_work_date date, p_reason text,
  p_started_at timestamptz default null, p_ended_at timestamptz default null,
  p_project uuid default null, p_time_entry uuid default null, p_minutes int default null
) returns dreampulse.time_corrections language plpgsql security definer set search_path = '' as $$
declare v dreampulse.time_corrections;
begin
  perform dreampulse_private.require_member(p_company);
  if p_work_date > dreampulse_private.local_date(p_company, now()) or p_work_date < current_date - 60 then
    perform dreampulse_private.fail('invalid_date', 'Corrections can cover the last 60 days.');
  end if;
  if p_kind = 'add_time' and (p_started_at is null or p_ended_at is null or p_ended_at <= p_started_at) then
    perform dreampulse_private.fail('invalid_range', 'Give a start and an end time.');
  end if;
  if p_kind = 'missing_clock_out' and p_ended_at is null then
    perform dreampulse_private.fail('invalid_range', 'Give the time you stopped working.');
  end if;
  if p_kind = 'change_project' and p_time_entry is null then
    perform dreampulse_private.fail('invalid_entry', 'Choose the time entry to move.');
  end if;
  if p_time_entry is not null and not exists (
    select 1 from dreampulse.time_entries where id = p_time_entry and user_id = auth.uid()
  ) then
    perform dreampulse_private.fail('invalid_entry', 'That time entry is not yours.');
  end if;
  if p_project is not null and not dreampulse_private.project_allowed(p_company, auth.uid(), p_project) then
    perform dreampulse_private.fail('project_not_assigned', 'That project is not assigned to you.');
  end if;
  insert into dreampulse.time_corrections (company_id, user_id, work_date, kind, started_at, ended_at, project_id,
                                           time_entry_id, minutes, reason)
  values (p_company, auth.uid(), p_work_date, p_kind, p_started_at, p_ended_at, p_project, p_time_entry, p_minutes, trim(p_reason))
  returning * into v;
  perform dreampulse_private.audit(p_company, 'correction.request', 'time_correction', v.id::text, auth.uid(), p_reason,
                                   jsonb_build_object('kind', p_kind, 'work_date', p_work_date));
  return v;
end $$;

create or replace function dreampulse.review_correction(p_id uuid, p_approve boolean, p_note text default null)
returns dreampulse.time_corrections language plpgsql security definer set search_path = '' as $$
declare
  v dreampulse.time_corrections;
  v_entry dreampulse.time_entries;
begin
  select * into v from dreampulse.time_corrections where id = p_id for update;
  if v.id is null then perform dreampulse_private.fail('not_found', 'Request not found.'); end if;
  perform dreampulse_private.require_admin(v.company_id);
  if v.status <> 'pending' then perform dreampulse_private.fail('invalid_state', 'This request was already handled.'); end if;
  if v.user_id = auth.uid() then perform dreampulse_private.fail('self_review', 'Ask another admin to review your own request.'); end if;

  if p_approve then
    if v.kind = 'missing_clock_out' then
      select * into v_entry from dreampulse.time_entries
      where user_id = v.user_id and company_id = v.company_id and ended_at is null
        and dreampulse_private.local_date(v.company_id, started_at) <= v.work_date;
      if v_entry.id is null then
        select * into v_entry from dreampulse.time_entries where id = v.time_entry_id;
      end if;
      if v_entry.id is null then perform dreampulse_private.fail('nothing_open', 'There is no open session to close.'); end if;
      if v.ended_at <= v_entry.started_at then perform dreampulse_private.fail('invalid_range', 'The end time is before the session started.'); end if;
      update dreampulse.time_entries set ended_at = v.ended_at, correction_id = v.id where id = v_entry.id;
      update dreampulse.breaks set ended_at = v.ended_at where time_entry_id = v_entry.id and ended_at is null;
      update dreampulse.live_status set status = 'offline', since = now() where company_id = v.company_id and user_id = v.user_id;
    elsif v.kind = 'add_time' then
      if exists (
        select 1 from dreampulse.time_entries
        where user_id = v.user_id and started_at < v.ended_at and coalesce(ended_at, now()) > v.started_at
      ) then
        perform dreampulse_private.fail('overlap', 'The requested time overlaps tracked time. Decline and ask for a narrower range.');
      end if;
      insert into dreampulse.time_entries (company_id, user_id, project_id, kind, started_at, ended_at, source, correction_id)
      values (v.company_id, v.user_id, v.project_id, 'work', v.started_at, v.ended_at, 'correction', v.id);
    elsif v.kind = 'change_project' then
      update dreampulse.time_entries set project_id = v.project_id, correction_id = v.id
      where id = v.time_entry_id and user_id = v.user_id and kind = 'work';
    end if;
    -- 'overtime' approval records the decision; hours are already tracked.
  end if;

  update dreampulse.time_corrections set status = case when p_approve then 'approved' else 'declined' end,
    reviewer_id = auth.uid(), reviewed_at = now(), review_note = p_note
  where id = p_id returning * into v;
  perform dreampulse_private.audit(v.company_id, case when p_approve then 'correction.approve' else 'correction.decline' end,
                                   'time_correction', v.id::text, v.user_id, p_note, jsonb_build_object('kind', v.kind));
  return v;
end $$;

create or replace function dreampulse_private.business_days(p_company uuid, p_from date, p_to date)
returns numeric language sql stable security definer set search_path = '' as $$
  select count(*)::numeric from generate_series(p_from, p_to, interval '1 day') d
  where extract(isodow from d) < 6
    and not exists (select 1 from dreampulse.holidays h where h.company_id = p_company and h.on_date = d::date);
$$;

create or replace function dreampulse.request_leave(p_company uuid, p_leave_type uuid, p_starts_on date, p_ends_on date,
                                                    p_half_day boolean default false, p_reason text default '')
returns dreampulse.leave_requests language plpgsql security definer set search_path = '' as $$
declare
  v dreampulse.leave_requests;
  v_type dreampulse.leave_types;
  v_days numeric;
begin
  perform dreampulse_private.require_member(p_company);
  select * into v_type from dreampulse.leave_types where id = p_leave_type and company_id = p_company and is_active;
  if v_type.id is null then perform dreampulse_private.fail('invalid_type', 'Choose a leave type.'); end if;
  if p_ends_on < p_starts_on then perform dreampulse_private.fail('invalid_range', 'The end date is before the start date.'); end if;
  if p_half_day and p_starts_on <> p_ends_on then perform dreampulse_private.fail('invalid_range', 'A half day is a single date.'); end if;
  if exists (
    select 1 from dreampulse.leave_requests
    where user_id = auth.uid() and status in ('pending', 'approved') and starts_on <= p_ends_on and ends_on >= p_starts_on
  ) then
    perform dreampulse_private.fail('overlap', 'You already have leave on some of these dates.');
  end if;
  v_days := case when p_half_day then 0.5 else dreampulse_private.business_days(p_company, p_starts_on, p_ends_on) end;
  if v_days <= 0 then perform dreampulse_private.fail('no_working_days', 'Those dates have no working days.'); end if;
  insert into dreampulse.leave_requests (company_id, user_id, leave_type_id, starts_on, ends_on, half_day, days, reason)
  values (p_company, auth.uid(), p_leave_type, p_starts_on, p_ends_on, p_half_day, v_days, coalesce(trim(p_reason), ''))
  returning * into v;
  perform dreampulse_private.audit(p_company, 'leave.request', 'leave_request', v.id::text, auth.uid(), null,
                                   jsonb_build_object('days', v_days, 'type', v_type.name));
  return v;
end $$;

create or replace function dreampulse.review_leave(p_id uuid, p_approve boolean, p_note text default null)
returns dreampulse.leave_requests language plpgsql security definer set search_path = '' as $$
declare v dreampulse.leave_requests;
begin
  select * into v from dreampulse.leave_requests where id = p_id for update;
  if v.id is null then perform dreampulse_private.fail('not_found', 'Request not found.'); end if;
  perform dreampulse_private.require_admin(v.company_id);
  if v.status <> 'pending' then perform dreampulse_private.fail('invalid_state', 'This request was already handled.'); end if;
  if v.user_id = auth.uid() then perform dreampulse_private.fail('self_review', 'Ask another admin to review your own request.'); end if;
  if not p_approve and length(trim(coalesce(p_note, ''))) < 3 then
    perform dreampulse_private.fail('reason_required', 'Tell the employee why the request is declined.');
  end if;
  update dreampulse.leave_requests set status = case when p_approve then 'approved' else 'declined' end,
    reviewer_id = auth.uid(), reviewed_at = now(), review_note = p_note
  where id = p_id returning * into v;
  if p_approve then
    insert into dreampulse.leave_balances (company_id, user_id, leave_type_id, year, entitled_days, used_days)
    values (v.company_id, v.user_id, v.leave_type_id, extract(year from v.starts_on)::int,
            (select annual_days from dreampulse.leave_types where id = v.leave_type_id), v.days)
    on conflict (user_id, leave_type_id, year) do update set used_days = dreampulse.leave_balances.used_days + excluded.used_days;
    perform dreampulse_private.recompute_day(v.company_id, v.user_id, d::date)
    from generate_series(v.starts_on, least(v.ends_on, current_date), interval '1 day') d;
  end if;
  perform dreampulse_private.audit(v.company_id, case when p_approve then 'leave.approve' else 'leave.decline' end,
                                   'leave_request', v.id::text, v.user_id, p_note, jsonb_build_object('days', v.days));
  return v;
end $$;

create or replace function dreampulse.cancel_request(p_table text, p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_company uuid; v_rows int;
begin
  if p_table not in ('leave_requests', 'time_corrections', 'shift_swaps', 'privacy_requests') then
    perform dreampulse_private.fail('invalid_table', 'Unknown request type.');
  end if;
  execute format('update dreampulse.%I set status = ''cancelled'' where id = $1 and user_id = $2 and status = ''pending'' returning company_id', p_table)
    into v_company using p_id, auth.uid();
  get diagnostics v_rows = row_count;
  if v_rows = 0 then perform dreampulse_private.fail('not_found', 'Only your own pending requests can be cancelled.'); end if;
  perform dreampulse_private.audit(v_company, 'request.cancel', p_table, p_id::text, auth.uid(), null, '{}'::jsonb);
end $$;

create or replace function dreampulse.request_shift_swap(p_company uuid, p_counterpart uuid, p_shift_date date, p_note text default null)
returns dreampulse.shift_swaps language plpgsql security definer set search_path = '' as $$
declare v dreampulse.shift_swaps;
begin
  perform dreampulse_private.require_member(p_company);
  if not exists (select 1 from dreampulse.memberships where company_id = p_company and user_id = p_counterpart and status = 'active') then
    perform dreampulse_private.fail('invalid_counterpart', 'Choose a colleague in your company.');
  end if;
  if p_shift_date < current_date then perform dreampulse_private.fail('invalid_date', 'Choose a future date.'); end if;
  insert into dreampulse.shift_swaps (company_id, user_id, counterpart_user_id, shift_date, note)
  values (p_company, auth.uid(), p_counterpart, p_shift_date, p_note) returning * into v;
  perform dreampulse_private.audit(p_company, 'swap.request', 'shift_swap', v.id::text, auth.uid(), null, '{}'::jsonb);
  return v;
end $$;

create or replace function dreampulse.review_shift_swap(p_id uuid, p_approve boolean, p_note text default null)
returns dreampulse.shift_swaps language plpgsql security definer set search_path = '' as $$
declare v dreampulse.shift_swaps;
begin
  select * into v from dreampulse.shift_swaps where id = p_id for update;
  if v.id is null then perform dreampulse_private.fail('not_found', 'Request not found.'); end if;
  perform dreampulse_private.require_admin(v.company_id);
  if v.status <> 'pending' then perform dreampulse_private.fail('invalid_state', 'This request was already handled.'); end if;
  update dreampulse.shift_swaps set status = case when p_approve then 'approved' else 'declined' end,
    reviewer_id = auth.uid(), reviewed_at = now(), review_note = p_note
  where id = p_id returning * into v;
  perform dreampulse_private.audit(v.company_id, case when p_approve then 'swap.approve' else 'swap.decline' end,
                                   'shift_swap', v.id::text, v.user_id, p_note, '{}'::jsonb);
  return v;
end $$;

create or replace function dreampulse.request_privacy(p_company uuid, p_kind text, p_capture uuid default null, p_reason text default '')
returns dreampulse.privacy_requests language plpgsql security definer set search_path = '' as $$
declare v dreampulse.privacy_requests;
begin
  perform dreampulse_private.require_member(p_company);
  if p_kind not in ('capture_delete', 'data_export', 'data_delete') then
    perform dreampulse_private.fail('invalid_kind', 'Unknown request.');
  end if;
  if p_kind = 'capture_delete' and not exists (
    select 1 from dreampulse.captures where id = p_capture and user_id = auth.uid() and deleted_at is null
  ) then
    perform dreampulse_private.fail('not_found', 'That capture is not yours or no longer exists.');
  end if;
  if exists (select 1 from dreampulse.privacy_requests where user_id = auth.uid() and kind = p_kind
             and capture_id is not distinct from p_capture and status = 'pending') then
    perform dreampulse_private.fail('duplicate', 'You already asked for this. It is waiting for review.');
  end if;
  insert into dreampulse.privacy_requests (company_id, user_id, kind, capture_id, reason)
  values (p_company, auth.uid(), p_kind, p_capture, coalesce(trim(p_reason), '')) returning * into v;
  perform dreampulse_private.audit(p_company, 'privacy.request', 'privacy_request', v.id::text, auth.uid(), p_reason,
                                   jsonb_build_object('kind', p_kind));
  return v;
end $$;

-- Returns the storage path to remove when a capture delete is approved.
create or replace function dreampulse.review_privacy(p_id uuid, p_approve boolean, p_response text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v dreampulse.privacy_requests;
  v_path text;
begin
  select * into v from dreampulse.privacy_requests where id = p_id for update;
  if v.id is null then perform dreampulse_private.fail('not_found', 'Request not found.'); end if;
  if not (dreampulse_private.is_admin(v.company_id) or dreampulse_private.is_super_admin()) then
    perform dreampulse_private.fail('forbidden', 'Only admins can review privacy requests.');
  end if;
  if v.status <> 'pending' then perform dreampulse_private.fail('invalid_state', 'This request was already handled.'); end if;
  if p_approve and v.kind = 'capture_delete' then
    update dreampulse.captures set deleted_at = now(), delete_reason = 'Employee request'
    where id = v.capture_id and deleted_at is null returning storage_path into v_path;
  end if;
  update dreampulse.privacy_requests set status = case when p_approve then 'approved' else 'declined' end,
    handled_by = auth.uid(), handled_at = now(), response = p_response
  where id = p_id returning * into v;
  perform dreampulse_private.audit(v.company_id, case when p_approve then 'privacy.approve' else 'privacy.decline' end,
                                   'privacy_request', v.id::text, v.user_id, p_response, jsonb_build_object('kind', v.kind));
  return jsonb_build_object('status', v.status, 'storage_path', v_path);
end $$;

-- ===========================================================================
-- Activity ingestion (batched, idempotent per hour bucket)
-- ===========================================================================
create or replace function dreampulse.record_activity(p_company uuid, p_device uuid, p_samples jsonb default '[]',
                                                      p_apps jsonb default '[]', p_sites jsonb default '[]')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_policy dreampulse.capture_policies := dreampulse_private.active_policy(p_company);
  v_tz text := dreampulse_private.company_tz(p_company);
  r jsonb;
  n_samples int := 0; n_apps int := 0; n_sites int := 0;
begin
  perform dreampulse_private.require_member(p_company);
  for r in select * from jsonb_array_elements(coalesce(p_samples, '[]')) loop
    insert into dreampulse.activity_samples (company_id, user_id, device_id, started_at, seconds, active_seconds)
    values (p_company, auth.uid(), p_device, (r->>'started_at')::timestamptz, (r->>'seconds')::int,
            least((r->>'active_seconds')::int, (r->>'seconds')::int));
    n_samples := n_samples + 1;
  end loop;
  if v_policy.track_apps then
    for r in select * from jsonb_array_elements(coalesce(p_apps, '[]')) loop
      insert into dreampulse.app_usage (company_id, user_id, day, hour, app_name, project_id, seconds)
      values (p_company, auth.uid(), ((r->>'at')::timestamptz at time zone v_tz)::date,
              extract(hour from (r->>'at')::timestamptz at time zone v_tz)::smallint,
              left(r->>'app_name', 120), nullif(r->>'project_id', '')::uuid, least(3600, (r->>'seconds')::int))
      on conflict (company_id, user_id, day, hour, app_name) do update
        set seconds = least(3600, dreampulse.app_usage.seconds + excluded.seconds);
      n_apps := n_apps + 1;
    end loop;
  end if;
  if v_policy.track_websites then
    for r in select * from jsonb_array_elements(coalesce(p_sites, '[]')) loop
      insert into dreampulse.site_usage (company_id, user_id, day, hour, domain, seconds)
      values (p_company, auth.uid(), ((r->>'at')::timestamptz at time zone v_tz)::date,
              extract(hour from (r->>'at')::timestamptz at time zone v_tz)::smallint,
              lower(split_part(regexp_replace(r->>'domain', '^[a-z]+://', ''), '/', 1)), least(3600, (r->>'seconds')::int))
      on conflict (company_id, user_id, day, hour, domain) do update
        set seconds = least(3600, dreampulse.site_usage.seconds + excluded.seconds);
      n_sites := n_sites + 1;
    end loop;
  end if;
  return jsonb_build_object('samples', n_samples, 'apps', n_apps, 'sites', n_sites);
end $$;

-- ===========================================================================
-- Session context
-- ===========================================================================
create or replace function dreampulse.my_context()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'user_id', auth.uid(),
    'is_super_admin', dreampulse_private.is_super_admin(),
    'profile', (select to_jsonb(p) from dreampulse.profiles p where p.id = auth.uid()),
    'memberships', coalesce((
      select jsonb_agg(jsonb_build_object(
        'company_id', c.id, 'company_name', c.name, 'company_slug', c.slug, 'timezone', c.timezone,
        'plan_id', c.plan_id, 'seat_limit', c.seat_limit, 'company_status', c.status, 'require_mfa', c.require_mfa,
        'role', m.role, 'is_owner', m.is_owner, 'title', m.title, 'username', m.username,
        'department', d.name) order by m.joined_at)
      from dreampulse.memberships m
      join dreampulse.companies c on c.id = m.company_id
      left join dreampulse.departments d on d.id = m.department_id
      where m.user_id = auth.uid() and m.status = 'active' and c.status in ('active', 'onboarding')
    ), '[]'::jsonb)
  );
$$;

-- Colleague names only, for leave calendars and swap pickers. No other data.
create or replace function dreampulse.colleagues(p_company uuid)
returns table (user_id uuid, full_name text) language sql stable security definer set search_path = '' as $$
  select m.user_id, p.full_name from dreampulse.memberships m join dreampulse.profiles p on p.id = m.user_id
  where m.company_id = p_company and m.status = 'active' and dreampulse_private.is_member(p_company)
  order by p.full_name;
$$;

-- ===========================================================================
-- Platform (super admin)
-- ===========================================================================
create or replace function dreampulse.platform_companies()
returns table (
  id uuid, name text, slug text, plan_id text, status text, seat_limit int, seats_used int, owner_name text,
  owner_email text, require_mfa boolean, admins_without_mfa int, mrr_cents int, devices_enrolled int,
  devices_online int, capture_policy text, policy_version int, storage_bytes bigint, last_active_at timestamptz,
  created_at timestamptz, timezone text, region text
) language plpgsql stable security definer set search_path = '' as $$
begin
  perform dreampulse_private.require_super_admin();
  return query
  select c.id, c.name, c.slug, c.plan_id, c.status, c.seat_limit,
    (select count(*)::int from dreampulse.memberships m where m.company_id = c.id and m.status = 'active'),
    (select p.full_name from dreampulse.memberships m join dreampulse.profiles p on p.id = m.user_id
      where m.company_id = c.id and m.is_owner limit 1),
    (select p.email from dreampulse.memberships m join dreampulse.profiles p on p.id = m.user_id
      where m.company_id = c.id and m.is_owner limit 1),
    c.require_mfa,
    (select count(*)::int from dreampulse.memberships m
      where m.company_id = c.id and m.role = 'admin' and m.status = 'active'
        and not exists (select 1 from auth.mfa_factors f where f.user_id = m.user_id and f.status = 'verified')),
    (select count(*)::int from dreampulse.memberships m where m.company_id = c.id and m.status = 'active')
      * pl.price_per_seat_cents,
    (select count(*)::int from dreampulse.devices d where d.company_id = c.id and d.status = 'active'),
    (select count(*)::int from dreampulse.devices d where d.company_id = c.id and d.status = 'active'
      and d.last_heartbeat_at > now() - interval '5 minutes'),
    (select cp.status from dreampulse.capture_policies cp where cp.company_id = c.id
      order by (cp.status = 'pending_approval') desc, (cp.status = 'active') desc, cp.version desc limit 1),
    (select cp.version from dreampulse.capture_policies cp where cp.company_id = c.id
      order by (cp.status = 'pending_approval') desc, (cp.status = 'active') desc, cp.version desc limit 1),
    coalesce((select sum(coalesce(cap.bytes, 0))::bigint from dreampulse.captures cap
      where cap.company_id = c.id and cap.deleted_at is null), 0),
    (select max(ls.last_heartbeat_at) from dreampulse.live_status ls where ls.company_id = c.id),
    c.created_at, c.timezone, c.region
  from dreampulse.companies c join dreampulse.plans pl on pl.id = c.plan_id
  order by c.created_at;
end $$;

create or replace function dreampulse.pending_policy_reviews()
returns table (policy_id uuid, company_id uuid, company_name text, version int, submitted_at timestamptz,
               screenshots_enabled boolean, capture_interval_minutes int, retention_days int, track_apps boolean,
               track_websites boolean, blur_by_default boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform dreampulse_private.require_super_admin();
  return query
  select cp.id, c.id, c.name, cp.version, cp.submitted_at, cp.screenshots_enabled, cp.capture_interval_minutes,
         cp.retention_days, cp.track_apps, cp.track_websites, cp.blur_by_default
  from dreampulse.capture_policies cp join dreampulse.companies c on c.id = cp.company_id
  where cp.status = 'pending_approval' order by cp.submitted_at;
end $$;

create or replace function dreampulse.set_company_status(p_company uuid, p_status text, p_reason text)
returns dreampulse.companies language plpgsql security definer set search_path = '' as $$
declare v dreampulse.companies;
begin
  perform dreampulse_private.require_super_admin();
  if p_status not in ('active', 'suspended', 'archived') then
    perform dreampulse_private.fail('invalid_status', 'Choose active, suspended or archived.');
  end if;
  if length(trim(coalesce(p_reason, ''))) < 8 then
    perform dreampulse_private.fail('reason_required', 'Give a reason of at least 8 characters.');
  end if;
  update dreampulse.companies set status = p_status where id = p_company returning * into v;
  if v.id is null then perform dreampulse_private.fail('not_found', 'Company not found.'); end if;
  perform dreampulse_private.audit(p_company, 'company.' || p_status, 'company', p_company::text, null, p_reason, '{}'::jsonb);
  return v;
end $$;

create or replace function dreampulse.set_company_plan(p_company uuid, p_plan text, p_seats int)
returns dreampulse.companies language plpgsql security definer set search_path = '' as $$
declare v dreampulse.companies; v_used int;
begin
  perform dreampulse_private.require_super_admin();
  select count(*) into v_used from dreampulse.memberships where company_id = p_company and status = 'active';
  if p_seats < v_used then
    perform dreampulse_private.fail('seats_in_use', format('This company already uses %s seats.', v_used));
  end if;
  update dreampulse.companies set plan_id = p_plan, seat_limit = p_seats where id = p_company returning * into v;
  perform dreampulse_private.audit(p_company, 'company.plan_change', 'company', p_company::text, null, null,
                                   jsonb_build_object('plan', p_plan, 'seats', p_seats));
  return v;
end $$;

-- ===========================================================================
-- Retention (service role only)
-- ===========================================================================
create or replace function dreampulse.retention_candidates(p_limit int default 500)
returns table (id uuid, company_id uuid, storage_path text, bytes int)
language sql stable security definer set search_path = '' as $$
  select c.id, c.company_id, c.storage_path, c.bytes from dreampulse.captures c
  where c.expires_at <= now() and c.deleted_at is null
  order by c.expires_at limit greatest(1, least(p_limit, 5000));
$$;

create or replace function dreampulse.retention_finish(p_run uuid, p_ids uuid[], p_objects int, p_bytes bigint, p_error text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_count int;
begin
  update dreampulse.captures set deleted_at = now(), delete_reason = 'Retention period ended'
  where id = any (p_ids) and deleted_at is null;
  get diagnostics v_count = row_count;
  update dreampulse.retention_runs set finished_at = now(), status = case when p_error is null then 'ok' else 'failed' end,
    captures_deleted = captures_deleted + v_count, objects_deleted = objects_deleted + p_objects,
    bytes_freed = bytes_freed + p_bytes, error = p_error
  where id = p_run;
  update dreampulse.jobs set last_run_at = now(), last_status = case when p_error is null then 'ok' else 'failed' end,
    last_error = p_error, attempts = case when p_error is null then 0 else attempts + 1 end,
    next_run_at = date_trunc('hour', now()) + interval '1 hour'
  where id = 'capture_retention';
  if v_count > 0 or p_error is not null then
    insert into dreampulse.audit_log (actor_label, action, target_type, target_id, metadata)
    values ('System', 'retention.run', 'retention_run', p_run::text,
            jsonb_build_object('captures_deleted', v_count, 'objects_deleted', p_objects, 'bytes_freed', p_bytes, 'error', p_error));
  end if;
end $$;

-- ===========================================================================
-- Seed purge (service role only). Deletes one batch in dependency order, in one transaction.
-- Refuses when real (non-seed) rows depend on seed companies, so real data is never touched.
-- ===========================================================================
create or replace function dreampulse.purge_seed_batch(p_batch uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_tables text[] := array[
    'device_heartbeats', 'activity_samples', 'app_usage', 'site_usage', 'privacy_requests', 'captures',
    'policy_acknowledgements', 'breaks', 'time_entries', 'time_corrections', 'attendance_days', 'leave_balances',
    'leave_requests', 'shift_swaps', 'live_status', 'shift_assignments', 'project_assignments', 'projects',
    'team_members', 'teams', 'devices', 'capture_policies', 'leave_types', 'holidays', 'app_rules', 'shifts',
    'invites', 'memberships', 'departments', 'provisioning_requests', 'platform_admins', 'health_checks',
    'retention_runs'];
  t text;
  v_count int;
  v_counts jsonb := '{}'::jsonb;
  v_conflicts int := 0;
  v_users uuid[];
begin
  if not exists (select 1 from dreampulse.seed_batches where id = p_batch) then
    perform dreampulse_private.fail('not_found', 'Seed batch not found.');
  end if;

  -- Guard: real rows inside seed companies would be lost by the cascade.
  foreach t in array v_tables loop
    if t in ('provisioning_requests', 'platform_admins', 'health_checks', 'retention_runs') then continue; end if;
    execute format(
      'select count(*) from dreampulse.%I x where x.company_id in (select id from dreampulse.companies where seed_batch_id = $1)
         and x.seed_batch_id is distinct from $1', t)
      into v_count using p_batch;
    v_conflicts := v_conflicts + v_count;
  end loop;
  if v_conflicts > 0 then
    perform dreampulse_private.fail('real_data_attached',
      format('%s real records were added to demo companies. Move or delete them first; demo data was not deleted.', v_conflicts));
  end if;

  select coalesce(array_agg(id), '{}') into v_users from dreampulse.profiles where seed_batch_id = p_batch;

  perform set_config('dreampulse.skip_rollup', 'on', true);
  perform set_config('dreampulse.seed_purge', p_batch::text, true);

  foreach t in array v_tables loop
    execute format('delete from dreampulse.%I where seed_batch_id = $1', t) using p_batch;
    get diagnostics v_count = row_count;
    v_counts := v_counts || jsonb_build_object(t, v_count);
  end loop;

  delete from dreampulse.audit_log where seed_batch_id = p_batch;
  get diagnostics v_count = row_count;
  v_counts := v_counts || jsonb_build_object('audit_log', v_count);

  delete from dreampulse.companies where seed_batch_id = p_batch;
  get diagnostics v_count = row_count;
  v_counts := v_counts || jsonb_build_object('companies', v_count);

  delete from dreampulse.profiles where seed_batch_id = p_batch;
  get diagnostics v_count = row_count;
  v_counts := v_counts || jsonb_build_object('profiles', v_count);

  -- Seeded auth users only (also marked app_metadata.is_seed = true).
  delete from auth.users u where u.id = any (v_users) and coalesce((u.raw_app_meta_data->>'is_seed')::boolean, false);
  get diagnostics v_count = row_count;
  v_counts := v_counts || jsonb_build_object('auth_users', v_count);

  update dreampulse.seed_batches set status = 'deleted', deleted_at = now() where id = p_batch;
  return v_counts;
end $$;

-- ===========================================================================
-- Guards and audit triggers for direct admin writes
-- ===========================================================================
create or replace function dreampulse_private.memberships_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if; -- service role / system
  if old.user_id = auth.uid() and (new.role <> old.role or new.status <> old.status) then
    perform dreampulse_private.fail('self_change', 'You cannot change your own role or status.');
  end if;
  if old.is_owner and (new.role <> old.role or new.status <> old.status) then
    perform dreampulse_private.fail('owner_protected', 'The company owner cannot be demoted or deactivated.');
  end if;
  if new.status = 'deactivated' and old.status <> 'deactivated' then
    new.deactivated_at := now();
  elsif new.status = 'active' then
    new.deactivated_at := null;
    if old.status <> 'active' and (
      select count(*) from dreampulse.memberships where company_id = new.company_id and status = 'active'
    ) >= (select seat_limit from dreampulse.companies where id = new.company_id) then
      perform dreampulse_private.fail('seat_limit', 'All seats are in use. Ask your platform admin for more seats.');
    end if;
  end if;
  return new;
end $$;
create trigger memberships_guard before update on dreampulse.memberships
  for each row execute function dreampulse_private.memberships_guard();

create or replace function dreampulse_private.audit_row_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_row jsonb := to_jsonb(coalesce(new, old));
  v_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_changed jsonb := '{}'::jsonb;
  k text;
begin
  if auth.uid() is null then return null; end if; -- seed/system writes are recorded by their own audit rows
  if tg_op = 'UPDATE' then
    for k in select jsonb_object_keys(v_row) loop
      if v_row->k is distinct from v_old->k then
        v_changed := v_changed || jsonb_build_object(k, jsonb_build_object('from', v_old->k, 'to', v_row->k));
      end if;
    end loop;
    if v_changed = '{}'::jsonb then return null; end if;
  end if;
  perform dreampulse_private.audit(
    (v_row->>'company_id')::uuid,
    tg_table_name || '.' || lower(tg_op),
    tg_table_name,
    coalesce(v_row->>'id', v_row->>'user_id'),
    case when tg_table_name = 'memberships' then (v_row->>'user_id')::uuid end,
    null,
    case when tg_op = 'UPDATE' then v_changed else jsonb_build_object('name', coalesce(v_row->>'name', v_row->>'code')) end
  );
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['memberships', 'companies', 'projects', 'teams', 'departments', 'shifts',
                           'shift_assignments', 'leave_types', 'leave_balances', 'app_rules', 'project_assignments'] loop
    execute format('create trigger %1$s_audit after insert or update or delete on dreampulse.%1$I
                    for each row execute function dreampulse_private.audit_row_change()', t);
  end loop;
end $$;

-- ===========================================================================
-- Grants
-- ===========================================================================
revoke all on all functions in schema dreampulse from public, anon;
grant execute on all functions in schema dreampulse to authenticated, service_role;
revoke execute on function dreampulse.retention_candidates(int) from authenticated;
revoke execute on function dreampulse.retention_finish(uuid, uuid[], int, bigint, text) from authenticated;
revoke execute on function dreampulse.purge_seed_batch(uuid) from authenticated;

-- Internal helpers run inside SECURITY DEFINER functions as their owner. Signed-in users only need
-- the predicates that RLS policies call.
revoke all on all functions in schema dreampulse_private from public, anon, authenticated;
grant execute on all functions in schema dreampulse_private to service_role;
grant execute on function
  dreampulse_private.is_super_admin(), dreampulse_private.is_member(uuid), dreampulse_private.is_admin(uuid),
  dreampulse_private.my_company_ids(), dreampulse_private.shares_company(uuid), dreampulse_private.admin_of_user(uuid)
to authenticated;
