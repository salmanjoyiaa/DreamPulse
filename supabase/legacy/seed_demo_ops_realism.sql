-- =============================================================================
-- DreamPulse: Dream Stays ops realism seed (attendance, activity, shifts, projects)
-- Run AFTER full_bootstrap.sql + seed_25_headcount.sql
-- All rows are real table data (editable/deletable via admin APIs).
-- =============================================================================

do $$
declare
  v_org uuid := '11111111-1111-1111-1111-111111111111';
  v_day date := (timezone('utc', now()))::date;
  v_day_start timestamptz := v_day::timestamptz + interval '4 hours'; -- ~09:00 Asia/Karachi-ish UTC+5
  v_tmpl_fd uuid;
  v_tmpl_gs uuid;
  v_tmpl_ops uuid;
  v_proj_msg uuid;
  v_proj_checkin uuid;
  v_proj_owner uuid;
  v_proj_channel uuid;
  v_proj_onboard uuid;
  v_team_fd uuid;
  v_team_gs uuid;
  r record;
  v_session uuid;
  v_status text;
  v_start timestamptz;
  v_worked int;
  v_break int;
  v_hash int;
begin
  if not exists (select 1 from dreampulse.organizations where id = v_org) then
    raise exception 'Org missing — run full_bootstrap.sql first';
  end if;

  -- Projects (ensure codes exist)
  insert into dreampulse.projects (organization_id, code, name, status, estimated_hours)
  values
    (v_org, 'GUEST-MSG', 'Guest messaging', 'active', 160),
    (v_org, 'CHECKIN', 'Check-in operations', 'active', 120),
    (v_org, 'OWNER-RPT', 'Owner reporting', 'active', 40),
    (v_org, 'CHANNEL', 'Channel manager sync', 'active', 80),
    (v_org, 'ONBOARD', 'Property onboarding', 'active', 60)
  on conflict (organization_id, code) do update
    set name = excluded.name, status = 'active', estimated_hours = excluded.estimated_hours;

  select id into v_proj_msg from dreampulse.projects where organization_id = v_org and code = 'GUEST-MSG';
  select id into v_proj_checkin from dreampulse.projects where organization_id = v_org and code = 'CHECKIN';
  select id into v_proj_owner from dreampulse.projects where organization_id = v_org and code = 'OWNER-RPT';
  select id into v_proj_channel from dreampulse.projects where organization_id = v_org and code = 'CHANNEL';
  select id into v_proj_onboard from dreampulse.projects where organization_id = v_org and code = 'ONBOARD';

  -- Shift templates
  insert into dreampulse.shift_templates (
    organization_id, name, timezone, start_time, end_time, break_minutes, goal_seconds, weekday_mask
  ) values
    (v_org, 'Front desk day', 'Asia/Karachi', '09:00', '17:30', 45, 27000, 62),
    (v_org, 'Guest support day', 'Asia/Karachi', '09:00', '17:30', 45, 27000, 62),
    (v_org, 'Ops standard', 'Asia/Karachi', '09:00', '18:00', 60, 28800, 62)
  on conflict (organization_id, name) do update
    set start_time = excluded.start_time,
        end_time = excluded.end_time,
        break_minutes = excluded.break_minutes,
        goal_seconds = excluded.goal_seconds,
        is_active = true;

  select id into v_tmpl_fd from dreampulse.shift_templates where organization_id = v_org and name = 'Front desk day';
  select id into v_tmpl_gs from dreampulse.shift_templates where organization_id = v_org and name = 'Guest support day';
  select id into v_tmpl_ops from dreampulse.shift_templates where organization_id = v_org and name = 'Ops standard';

  -- Teams
  insert into dreampulse.teams (organization_id, name)
  select v_org, x from (values ('Front desk floor'), ('Guest support desk')) as t(x)
  where not exists (
    select 1 from dreampulse.teams tm where tm.organization_id = v_org and tm.name = t.x
  );

  select id into v_team_fd from dreampulse.teams where organization_id = v_org and name = 'Front desk floor';
  select id into v_team_gs from dreampulse.teams where organization_id = v_org and name = 'Guest support desk';

  -- Assign shifts, projects, teams, attendance, activity per active membership
  for r in
    select om.id as membership_id, om.department, om.role, p.email, mls.status::text as live_status
    from dreampulse.organization_memberships om
    join dreampulse.profiles p on p.id = om.user_id
    left join dreampulse.member_live_status mls on mls.membership_id = om.id
    where om.organization_id = v_org and om.is_active = true
  loop
    v_hash := abs(hashtext(coalesce(r.email, r.membership_id::text)));

    -- Shift assignment
    insert into dreampulse.shift_assignments (
      organization_id, membership_id, template_id, effective_from
    )
    values (
      v_org,
      r.membership_id,
      case
        when r.department ilike '%front%' then v_tmpl_fd
        when r.department ilike '%guest%' then v_tmpl_gs
        else v_tmpl_ops
      end,
      v_day - 14
    )
    on conflict (membership_id, template_id, effective_from) do nothing;

    -- Project assignment (primary)
    insert into dreampulse.project_assignments (
      organization_id, project_id, membership_id, starts_at
    )
    values (
      v_org,
      case
        when r.department ilike '%guest%' then v_proj_msg
        when r.department ilike '%front%' then v_proj_checkin
        when r.department ilike '%finance%' then v_proj_owner
        when r.department ilike '%onboard%' then v_proj_onboard
        else v_proj_channel
      end,
      r.membership_id,
      now() - interval '30 days'
    )
    on conflict do nothing;

    -- Team membership
    if r.department ilike '%front%' and v_team_fd is not null then
      insert into dreampulse.team_memberships (team_id, membership_id)
      values (v_team_fd, r.membership_id)
      on conflict do nothing;
    elsif r.department ilike '%guest%' and v_team_gs is not null then
      insert into dreampulse.team_memberships (team_id, membership_id)
      values (v_team_gs, r.membership_id)
      on conflict do nothing;
    end if;

    -- Close any prior open sessions for clean seed
    update dreampulse.attendance_sessions
    set ended_at = coalesce(ended_at, now() - interval '1 minute'),
        state = 'clocked_out'
    where organization_id = v_org
      and membership_id = r.membership_id
      and ended_at is null;

    v_status := coalesce(r.live_status, 'offline');
    v_worked := 4 * 3600 + (v_hash % 12000); -- 4–7.3h
    v_break := 15 * 60 + (v_hash % 2400);
    v_start := v_day_start + ((v_hash % 25) || ' minutes')::interval;

    if v_status = 'on_leave' then
      -- no session
      null;
    elsif v_status in ('working', 'on_break', 'auto_break') then
      insert into dreampulse.attendance_sessions (
        organization_id, membership_id, started_at, ended_at, state
      ) values (
        v_org,
        r.membership_id,
        v_start,
        null,
        case when v_status = 'working' then 'working_on_task'::dreampulse.session_state
             when v_status = 'auto_break' then 'auto_idle_break'::dreampulse.session_state
             else 'manual_break'::dreampulse.session_state end
      )
      returning id into v_session;

      insert into dreampulse.attendance_events (
        organization_id, membership_id, session_id, event_type, event_at, idempotency_key, payload
      ) values (
        v_org, r.membership_id, v_session, 'clock_in', v_start,
        'seed-clockin-' || r.membership_id::text || '-' || v_day::text,
        '{}'::jsonb
      ) on conflict do nothing;

      insert into dreampulse.work_intervals (
        organization_id, membership_id, session_id, project_id, started_at, ended_at, is_break
      ) values (
        v_org, r.membership_id, v_session,
        case
          when r.department ilike '%guest%' then v_proj_msg
          when r.department ilike '%front%' then v_proj_checkin
          when r.department ilike '%finance%' then v_proj_owner
          else v_proj_channel
        end,
        v_start,
        now() - (v_break || ' seconds')::interval,
        false
      );

      insert into dreampulse.work_intervals (
        organization_id, membership_id, session_id, project_id, started_at, ended_at, is_break, break_kind
      ) values (
        v_org, r.membership_id, v_session, null,
        now() - (v_break || ' seconds')::interval,
        case when v_status = 'working' then now() - interval '30 seconds' else null end,
        true,
        case when v_status = 'auto_break' then 'auto_idle' else 'manual' end
      );
    else
      -- offline: completed morning session
      insert into dreampulse.attendance_sessions (
        organization_id, membership_id, started_at, ended_at, state
      ) values (
        v_org,
        r.membership_id,
        v_start,
        v_start + (v_worked || ' seconds')::interval,
        'clocked_out'::dreampulse.session_state
      )
      returning id into v_session;

      insert into dreampulse.attendance_events (
        organization_id, membership_id, session_id, event_type, event_at, idempotency_key
      ) values
        (v_org, r.membership_id, v_session, 'clock_in', v_start, 'seed-off-in-' || r.membership_id::text || '-' || v_day::text),
        (v_org, r.membership_id, v_session, 'clock_out', v_start + (v_worked || ' seconds')::interval, 'seed-off-out-' || r.membership_id::text || '-' || v_day::text)
      on conflict do nothing;

      insert into dreampulse.work_intervals (
        organization_id, membership_id, session_id, project_id, started_at, ended_at, is_break
      ) values (
        v_org, r.membership_id, v_session, v_proj_checkin,
        v_start, v_start + (v_worked || ' seconds')::interval, false
      );
    end if;

    -- Activity apps/sites for today
    insert into dreampulse.activity_buckets (
      organization_id, membership_id, kind, label, bundle_or_host, seconds, day, last_seen_at
    ) values
      (v_org, r.membership_id, 'app', 'Google Chrome', 'chrome', 3600 + (v_hash % 5000), v_day, now()),
      (v_org, r.membership_id, 'app', 'Slack', 'slack', 1800 + (v_hash % 2400), v_day, now()),
      (v_org, r.membership_id, 'app', 'Cursor', 'cursor', 2400 + (v_hash % 3600), v_day, now()),
      (v_org, r.membership_id, 'app', 'Notion', 'notion', 900 + (v_hash % 1800), v_day, now()),
      (v_org, r.membership_id, 'app', 'Zoom', 'zoom', 600 + (v_hash % 1200), v_day, now()),
      (v_org, r.membership_id, 'site', 'github.com', 'github.com', 1200 + (v_hash % 2000), v_day, now()),
      (v_org, r.membership_id, 'site', 'docs.google.com', 'docs.google.com', 800 + (v_hash % 1500), v_day, now()),
      (v_org, r.membership_id, 'site', 'linear.app', 'linear.app', 400 + (v_hash % 900), v_day, now())
    on conflict (organization_id, membership_id, day, kind, label) do update
      set seconds = excluded.seconds, last_seen_at = now(), bundle_or_host = excluded.bundle_or_host;
  end loop;

  -- Ensure approved policy tracks apps/sites/screenshots for demo realism
  update dreampulse.policy_versions
  set track_applications = true,
      track_websites = true,
      screenshots_enabled = true
  where organization_id = v_org
    and approved = true;
end $$;
