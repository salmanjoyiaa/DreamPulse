-- =============================================================================
-- DreamPulse full bootstrap SQL
-- Run in Supabase SQL Editor (one shot).
-- Isolates all DreamPulse objects in schema: dreampulse
-- Safe for projects that already have public.organizations / profiles / roles.
-- =============================================================================

create extension if not exists "pgcrypto";

create schema if not exists dreampulse;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
do $$ begin
  create type dreampulse.org_role as enum (
    'superadmin', 'owner', 'admin', 'manager', 'employee', 'auditor'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type dreampulse.session_state as enum (
    'clocked_out',
    'working_unassigned',
    'working_on_task',
    'manual_break',
    'auto_idle_break',
    'privacy_pause',
    'suspended',
    'needs_review'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type dreampulse.pulse_status as enum (
    'working', 'on_break', 'auto_break', 'stale', 'offline', 'on_leave'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type dreampulse.pulse_source as enum (
    'desktop_heartbeat', 'desktop_event', 'web_presence'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type dreampulse.approval_type as enum (
    'time_correction', 'leave', 'enrollment', 'policy'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type dreampulse.approval_status as enum (
    'open', 'approved', 'rejected', 'cancelled'
  );
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Core tenancy / identity
-- ---------------------------------------------------------------------------
create table if not exists dreampulse.organizations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  timezone text not null default 'Asia/Karachi',
  plan_tier text not null default 'pro' check (plan_tier in ('basic', 'pro', 'enterprise')),
  status text not null default 'active' check (status in ('active', 'suspended', 'closed')),
  created_at timestamptz not null default now()
);

create table if not exists dreampulse.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists dreampulse.organization_memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references dreampulse.organizations(id) on delete cascade,
  user_id uuid not null references dreampulse.profiles(id) on delete cascade,
  role dreampulse.org_role not null default 'employee',
  department text,
  title text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (organization_id, user_id)
);

create index if not exists dp_memberships_org_idx
  on dreampulse.organization_memberships (organization_id, is_active);

create table if not exists dreampulse.permissions (
  permission_key text primary key,
  description text
);

create table if not exists dreampulse.role_permissions (
  role dreampulse.org_role not null,
  permission_key text not null references dreampulse.permissions(permission_key) on delete cascade,
  primary key (role, permission_key)
);

-- ---------------------------------------------------------------------------
-- Org structure / projects
-- ---------------------------------------------------------------------------
create table if not exists dreampulse.departments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references dreampulse.organizations(id) on delete cascade,
  name text not null,
  unique (organization_id, name)
);

create table if not exists dreampulse.projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references dreampulse.organizations(id) on delete cascade,
  code text not null,
  name text not null,
  status text not null default 'active' check (status in ('draft', 'active', 'paused', 'archived')),
  estimated_hours integer,
  created_at timestamptz not null default now(),
  unique (organization_id, code)
);

create table if not exists dreampulse.project_assignments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references dreampulse.organizations(id) on delete cascade,
  project_id uuid not null references dreampulse.projects(id) on delete cascade,
  membership_id uuid not null references dreampulse.organization_memberships(id) on delete cascade,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  unique (project_id, membership_id, starts_at)
);

-- ---------------------------------------------------------------------------
-- Devices / policy
-- ---------------------------------------------------------------------------
create table if not exists dreampulse.devices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references dreampulse.organizations(id) on delete cascade,
  membership_id uuid not null references dreampulse.organization_memberships(id) on delete cascade,
  device_alias text not null,
  ownership text not null default 'company' check (ownership in ('company', 'personal')),
  os_name text,
  os_version text,
  app_version text,
  approved boolean not null default false,
  revoked_at timestamptz,
  last_seen_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists dreampulse.policy_versions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references dreampulse.organizations(id) on delete cascade,
  version_label text not null,
  screenshots_enabled boolean not null default false,
  screenshot_interval_seconds integer not null default 300,
  retention_hours integer not null default 168 check (retention_hours <= 168),
  idle_warning_seconds integer not null default 240,
  idle_auto_break_seconds integer not null default 300,
  effective_at timestamptz not null default now(),
  approved boolean not null default false,
  created_at timestamptz not null default now(),
  unique (organization_id, version_label)
);

create table if not exists dreampulse.policy_acknowledgments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references dreampulse.organizations(id) on delete cascade,
  membership_id uuid not null references dreampulse.organization_memberships(id) on delete cascade,
  policy_version_id uuid not null references dreampulse.policy_versions(id) on delete cascade,
  acknowledged_at timestamptz not null default now(),
  unique (membership_id, policy_version_id)
);

-- ---------------------------------------------------------------------------
-- Attendance ledger + pulses
-- ---------------------------------------------------------------------------
create table if not exists dreampulse.attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references dreampulse.organizations(id) on delete cascade,
  membership_id uuid not null references dreampulse.organization_memberships(id) on delete cascade,
  device_id uuid references dreampulse.devices(id) on delete set null,
  policy_version_id uuid references dreampulse.policy_versions(id) on delete set null,
  started_at timestamptz not null,
  ended_at timestamptz,
  state dreampulse.session_state not null default 'working_unassigned',
  created_at timestamptz not null default now()
);

create unique index if not exists dp_one_open_session
  on dreampulse.attendance_sessions (organization_id, membership_id)
  where ended_at is null;

create table if not exists dreampulse.attendance_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references dreampulse.organizations(id) on delete cascade,
  membership_id uuid not null references dreampulse.organization_memberships(id) on delete cascade,
  session_id uuid not null references dreampulse.attendance_sessions(id) on delete cascade,
  event_type text not null,
  event_at timestamptz not null,
  idempotency_key text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (organization_id, idempotency_key)
);

create table if not exists dreampulse.work_intervals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references dreampulse.organizations(id) on delete cascade,
  membership_id uuid not null references dreampulse.organization_memberships(id) on delete cascade,
  session_id uuid not null references dreampulse.attendance_sessions(id) on delete cascade,
  project_id uuid references dreampulse.projects(id) on delete set null,
  started_at timestamptz not null,
  ended_at timestamptz,
  is_break boolean not null default false,
  break_kind text check (break_kind is null or break_kind in ('manual', 'auto_idle', 'privacy')),
  validation_status text not null default 'accepted' check (validation_status in ('accepted', 'pending', 'rejected')),
  created_at timestamptz not null default now()
);

create table if not exists dreampulse.realtime_pulses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references dreampulse.organizations(id) on delete cascade,
  membership_id uuid not null references dreampulse.organization_memberships(id) on delete cascade,
  pulse_at timestamptz not null default now(),
  pulse_source dreampulse.pulse_source not null,
  status dreampulse.pulse_status not null,
  interaction_pct integer check (interaction_pct between 0 and 100),
  current_project_id uuid references dreampulse.projects(id) on delete set null,
  sequence_no bigint,
  created_at timestamptz not null default now()
);

create index if not exists dp_pulses_org_time_idx
  on dreampulse.realtime_pulses (organization_id, pulse_at desc);

create index if not exists dp_pulses_member_time_idx
  on dreampulse.realtime_pulses (membership_id, pulse_at desc);

create table if not exists dreampulse.member_live_status (
  membership_id uuid primary key references dreampulse.organization_memberships(id) on delete cascade,
  organization_id uuid not null references dreampulse.organizations(id) on delete cascade,
  status dreampulse.pulse_status not null default 'offline',
  current_project_id uuid references dreampulse.projects(id) on delete set null,
  interaction_pct integer,
  last_pulse_at timestamptz,
  last_source dreampulse.pulse_source,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Screenshots / approvals / audit
-- ---------------------------------------------------------------------------
create table if not exists dreampulse.screenshots (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references dreampulse.organizations(id) on delete cascade,
  membership_id uuid not null references dreampulse.organization_memberships(id) on delete cascade,
  session_id uuid references dreampulse.attendance_sessions(id) on delete set null,
  object_path text,
  capture_status text not null default 'skipped' check (capture_status in ('captured', 'skipped', 'deleted')),
  skip_reason text,
  captured_at timestamptz not null,
  expires_at timestamptz not null,
  bytes int,
  width int,
  height int,
  created_at timestamptz not null default now(),
  check (expires_at <= captured_at + interval '168 hours')
);

create table if not exists dreampulse.approvals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references dreampulse.organizations(id) on delete cascade,
  membership_id uuid not null references dreampulse.organization_memberships(id) on delete cascade,
  requested_by uuid references dreampulse.profiles(id),
  decided_by uuid references dreampulse.profiles(id),
  approval_type dreampulse.approval_type not null,
  status dreampulse.approval_status not null default 'open',
  detail text not null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists dreampulse.audit_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references dreampulse.organizations(id) on delete cascade,
  actor_user_id uuid,
  action text not null,
  target_type text,
  target_id text,
  result text not null default 'ok',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists dreampulse.daily_employee_summaries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references dreampulse.organizations(id) on delete cascade,
  membership_id uuid not null references dreampulse.organization_memberships(id) on delete cascade,
  work_date date not null,
  net_work_seconds integer not null default 0,
  logged_seconds integer not null default 0,
  unlogged_seconds integer not null default 0,
  break_seconds integer not null default 0,
  goal_seconds integer not null default 27000,
  unique (membership_id, work_date)
);

-- ---------------------------------------------------------------------------
-- Helper functions
-- ---------------------------------------------------------------------------
create or replace function dreampulse.current_membership(p_org_id uuid)
returns uuid
language sql
stable
security invoker
set search_path = dreampulse, public
as $$
  select m.id
  from dreampulse.organization_memberships m
  where m.organization_id = p_org_id
    and m.user_id = auth.uid()
    and m.is_active = true
  limit 1;
$$;

create or replace function dreampulse.has_org_role(p_org_id uuid, p_roles dreampulse.org_role[])
returns boolean
language sql
stable
security invoker
set search_path = dreampulse, public
as $$
  select exists (
    select 1
    from dreampulse.organization_memberships m
    where m.organization_id = p_org_id
      and m.user_id = auth.uid()
      and m.is_active = true
      and m.role = any (p_roles)
  );
$$;

create or replace function dreampulse.upsert_live_status(
  p_org_id uuid,
  p_membership_id uuid,
  p_status dreampulse.pulse_status,
  p_source dreampulse.pulse_source,
  p_interaction_pct integer default null,
  p_project_id uuid default null
)
returns void
language plpgsql
security invoker
set search_path = dreampulse, public
as $$
begin
  insert into dreampulse.member_live_status (
    membership_id, organization_id, status, current_project_id, interaction_pct, last_pulse_at, last_source, updated_at
  ) values (
    p_membership_id, p_org_id, p_status, p_project_id, p_interaction_pct, now(), p_source, now()
  )
  on conflict (membership_id) do update set
    status = excluded.status,
    current_project_id = excluded.current_project_id,
    interaction_pct = excluded.interaction_pct,
    last_pulse_at = excluded.last_pulse_at,
    last_source = excluded.last_source,
    updated_at = now();
end;
$$;

create or replace function dreampulse.push_pulse(
  p_org_id uuid,
  p_status dreampulse.pulse_status,
  p_source dreampulse.pulse_source,
  p_interaction_pct integer default null,
  p_project_id uuid default null
)
returns uuid
language plpgsql
security invoker
set search_path = dreampulse, public
as $$
declare
  v_membership_id uuid;
  v_pulse_id uuid;
begin
  v_membership_id := dreampulse.current_membership(p_org_id);
  if v_membership_id is null then
    raise exception 'membership_not_found';
  end if;

  insert into dreampulse.realtime_pulses (
    organization_id, membership_id, pulse_at, pulse_source, status, interaction_pct, current_project_id
  ) values (
    p_org_id, v_membership_id, now(), p_source, p_status, p_interaction_pct, p_project_id
  ) returning id into v_pulse_id;

  perform dreampulse.upsert_live_status(
    p_org_id, v_membership_id, p_status, p_source, p_interaction_pct, p_project_id
  );

  return v_pulse_id;
end;
$$;

create or replace function dreampulse.clock_in(
  p_org_id uuid,
  p_device_id uuid default null
)
returns uuid
language plpgsql
security invoker
set search_path = dreampulse, public
as $$
declare
  v_membership_id uuid;
  v_session_id uuid;
begin
  v_membership_id := dreampulse.current_membership(p_org_id);
  if v_membership_id is null then
    raise exception 'membership_not_found';
  end if;

  insert into dreampulse.attendance_sessions (
    organization_id, membership_id, device_id, started_at, state
  ) values (
    p_org_id, v_membership_id, p_device_id, now(), 'working_unassigned'
  ) returning id into v_session_id;

  insert into dreampulse.attendance_events (
    organization_id, membership_id, session_id, event_type, event_at, idempotency_key
  ) values (
    p_org_id, v_membership_id, v_session_id, 'clock_in', now(), gen_random_uuid()::text
  );

  perform dreampulse.push_pulse(p_org_id, 'working', 'desktop_event', 100, null);
  return v_session_id;
end;
$$;

create or replace function dreampulse.transition_attendance(
  p_org_id uuid,
  p_action text,
  p_project_id uuid default null
)
returns jsonb
language plpgsql
security invoker
set search_path = dreampulse, public
as $$
declare
  v_membership_id uuid;
  v_session dreampulse.attendance_sessions%rowtype;
  v_status dreampulse.pulse_status;
begin
  v_membership_id := dreampulse.current_membership(p_org_id);
  if v_membership_id is null then
    raise exception 'membership_not_found';
  end if;

  select * into v_session
  from dreampulse.attendance_sessions s
  where s.organization_id = p_org_id
    and s.membership_id = v_membership_id
    and s.ended_at is null
  for update;

  if not found and p_action <> 'clock_in' then
    raise exception 'no_open_session';
  end if;

  if p_action = 'pause' then
    update dreampulse.attendance_sessions set state = 'manual_break' where id = v_session.id;
    v_status := 'on_break';
  elsif p_action = 'auto_break' then
    update dreampulse.attendance_sessions set state = 'auto_idle_break' where id = v_session.id;
    v_status := 'auto_break';
  elsif p_action = 'resume' then
    update dreampulse.attendance_sessions
      set state = case when p_project_id is null then 'working_unassigned' else 'working_on_task' end
    where id = v_session.id;
    v_status := 'working';
  elsif p_action = 'clock_out' then
    update dreampulse.attendance_sessions
      set state = 'clocked_out', ended_at = now()
    where id = v_session.id;
    v_status := 'offline';
  else
    raise exception 'invalid_action';
  end if;

  insert into dreampulse.attendance_events (
    organization_id, membership_id, session_id, event_type, event_at, payload
  ) values (
    p_org_id, v_membership_id, coalesce(v_session.id, '00000000-0000-0000-0000-000000000000'::uuid), p_action, now(),
    jsonb_build_object('project_id', p_project_id)
  );

  perform dreampulse.push_pulse(p_org_id, v_status, 'desktop_event', null, p_project_id);

  return jsonb_build_object(
    'status', v_status,
    'session_id', v_session.id,
    'membership_id', v_membership_id
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table dreampulse.organizations enable row level security;
alter table dreampulse.profiles enable row level security;
alter table dreampulse.organization_memberships enable row level security;
alter table dreampulse.projects enable row level security;
alter table dreampulse.project_assignments enable row level security;
alter table dreampulse.devices enable row level security;
alter table dreampulse.policy_versions enable row level security;
alter table dreampulse.attendance_sessions enable row level security;
alter table dreampulse.attendance_events enable row level security;
alter table dreampulse.work_intervals enable row level security;
alter table dreampulse.realtime_pulses enable row level security;
alter table dreampulse.member_live_status enable row level security;
alter table dreampulse.screenshots enable row level security;
alter table dreampulse.approvals enable row level security;
alter table dreampulse.audit_events enable row level security;
alter table dreampulse.daily_employee_summaries enable row level security;

-- profiles
drop policy if exists dp_profiles_self on dreampulse.profiles;
create policy dp_profiles_self on dreampulse.profiles
for select to authenticated
using (id = auth.uid());

drop policy if exists dp_profiles_self_update on dreampulse.profiles;
create policy dp_profiles_self_update on dreampulse.profiles
for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

-- memberships
drop policy if exists dp_memberships_self on dreampulse.organization_memberships;
create policy dp_memberships_self on dreampulse.organization_memberships
for select to authenticated
using (
  user_id = auth.uid()
  or dreampulse.has_org_role(organization_id, array['superadmin','owner','admin','manager']::dreampulse.org_role[])
);

-- organizations
drop policy if exists dp_orgs_member_read on dreampulse.organizations;
create policy dp_orgs_member_read on dreampulse.organizations
for select to authenticated
using (
  exists (
    select 1 from dreampulse.organization_memberships m
    where m.organization_id = organizations.id
      and m.user_id = auth.uid()
      and m.is_active
  )
);

-- projects
drop policy if exists dp_projects_read on dreampulse.projects;
create policy dp_projects_read on dreampulse.projects
for select to authenticated
using (
  exists (
    select 1 from dreampulse.organization_memberships m
    where m.organization_id = projects.organization_id
      and m.user_id = auth.uid()
      and m.is_active
  )
);

-- pulses / live status (org members can read; only self can insert via RPC normally)
drop policy if exists dp_pulses_read on dreampulse.realtime_pulses;
create policy dp_pulses_read on dreampulse.realtime_pulses
for select to authenticated
using (
  exists (
    select 1 from dreampulse.organization_memberships m
    where m.organization_id = realtime_pulses.organization_id
      and m.user_id = auth.uid()
      and m.is_active
  )
);

drop policy if exists dp_pulses_insert_self on dreampulse.realtime_pulses;
create policy dp_pulses_insert_self on dreampulse.realtime_pulses
for insert to authenticated
with check (membership_id = dreampulse.current_membership(organization_id));

drop policy if exists dp_live_read on dreampulse.member_live_status;
create policy dp_live_read on dreampulse.member_live_status
for select to authenticated
using (
  exists (
    select 1 from dreampulse.organization_memberships m
    where m.organization_id = member_live_status.organization_id
      and m.user_id = auth.uid()
      and m.is_active
  )
);

-- attendance self + managers
drop policy if exists dp_sessions_read on dreampulse.attendance_sessions;
create policy dp_sessions_read on dreampulse.attendance_sessions
for select to authenticated
using (
  membership_id = dreampulse.current_membership(organization_id)
  or dreampulse.has_org_role(organization_id, array['superadmin','owner','admin','manager']::dreampulse.org_role[])
);

drop policy if exists dp_approvals_read on dreampulse.approvals;
create policy dp_approvals_read on dreampulse.approvals
for select to authenticated
using (
  membership_id = dreampulse.current_membership(organization_id)
  or dreampulse.has_org_role(organization_id, array['superadmin','owner','admin','manager']::dreampulse.org_role[])
);

drop policy if exists dp_approvals_update_managers on dreampulse.approvals;
create policy dp_approvals_update_managers on dreampulse.approvals
for update to authenticated
using (dreampulse.has_org_role(organization_id, array['superadmin','owner','admin','manager']::dreampulse.org_role[]))
with check (dreampulse.has_org_role(organization_id, array['superadmin','owner','admin','manager']::dreampulse.org_role[]));

drop policy if exists dp_screenshots_self on dreampulse.screenshots;
create policy dp_screenshots_self on dreampulse.screenshots
for select to authenticated
using (
  membership_id = dreampulse.current_membership(organization_id)
  or dreampulse.has_org_role(organization_id, array['superadmin','owner','admin']::dreampulse.org_role[])
);

drop policy if exists dp_audit_admins on dreampulse.audit_events;
create policy dp_audit_admins on dreampulse.audit_events
for select to authenticated
using (dreampulse.has_org_role(organization_id, array['superadmin','owner','admin','auditor']::dreampulse.org_role[]));

-- Grants (schema exposure)
grant usage on schema dreampulse to authenticated, anon, service_role;
grant select, insert, update on all tables in schema dreampulse to authenticated;
grant usage, select on all sequences in schema dreampulse to authenticated;
grant execute on all functions in schema dreampulse to authenticated;

alter default privileges in schema dreampulse
  grant select, insert, update on tables to authenticated;

-- Realtime publication (ignore if already added)
do $$ begin
  alter publication supabase_realtime add table dreampulse.realtime_pulses;
exception when duplicate_object then null; when undefined_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table dreampulse.member_live_status;
exception when duplicate_object then null; when undefined_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Seed: Dream Stays org + 25 synthetic members metadata + projects
-- NOTE: auth.users must be created via Auth/API. Seed memberships after users exist.
-- ---------------------------------------------------------------------------
insert into dreampulse.organizations (id, slug, name, timezone, plan_tier)
values (
  '11111111-1111-1111-1111-111111111111',
  'dream-stays',
  'Dream Stays',
  'Asia/Karachi',
  'enterprise'
)
on conflict (id) do nothing;

insert into dreampulse.permissions (permission_key, description) values
('attendance.read.self', 'Read own attendance'),
('attendance.read.team', 'Read team attendance'),
('attendance.read.org', 'Read org attendance'),
('attendance.adjust', 'Adjust attendance'),
('projects.read.assigned', 'Read assigned projects'),
('projects.manage', 'Manage projects'),
('screenshots.read.self', 'Read own screenshots'),
('screenshots.read.team', 'Read team screenshots'),
('approvals.decide', 'Approve or reject requests'),
('roles.manage', 'Manage roles'),
('audit.read', 'Read audit events'),
('assistant.use', 'Use Ask DreamPulse')
on conflict (permission_key) do nothing;

insert into dreampulse.role_permissions (role, permission_key) values
('employee', 'attendance.read.self'),
('employee', 'projects.read.assigned'),
('employee', 'screenshots.read.self'),
('employee', 'assistant.use'),
('manager', 'attendance.read.self'),
('manager', 'attendance.read.team'),
('manager', 'approvals.decide'),
('manager', 'assistant.use'),
('admin', 'attendance.read.org'),
('admin', 'projects.manage'),
('admin', 'approvals.decide'),
('admin', 'audit.read'),
('admin', 'assistant.use'),
('superadmin', 'attendance.read.org'),
('superadmin', 'projects.manage'),
('superadmin', 'roles.manage'),
('superadmin', 'audit.read'),
('superadmin', 'assistant.use'),
('owner', 'attendance.read.org'),
('owner', 'projects.manage'),
('owner', 'roles.manage'),
('owner', 'audit.read'),
('owner', 'assistant.use')
on conflict do nothing;

insert into dreampulse.departments (organization_id, name) values
('11111111-1111-1111-1111-111111111111', 'Front desk'),
('11111111-1111-1111-1111-111111111111', 'Guest support'),
('11111111-1111-1111-1111-111111111111', 'Finance & ops'),
('11111111-1111-1111-1111-111111111111', 'Housekeeping ops'),
('11111111-1111-1111-1111-111111111111', 'Onboarding')
on conflict do nothing;

insert into dreampulse.projects (organization_id, code, name, status, estimated_hours) values
('11111111-1111-1111-1111-111111111111', 'GM', 'Guest messaging', 'active', 160),
('11111111-1111-1111-1111-111111111111', 'CO', 'Check-in operations', 'active', 120),
('11111111-1111-1111-1111-111111111111', 'OR', 'Owner reporting', 'active', 40),
('11111111-1111-1111-1111-111111111111', 'CM', 'Channel manager sync', 'active', 80),
('11111111-1111-1111-1111-111111111111', 'PO', 'Property onboarding', 'active', 60)
on conflict do nothing;

insert into dreampulse.policy_versions (
  organization_id, version_label, screenshots_enabled, approved, retention_hours
) values (
  '11111111-1111-1111-1111-111111111111', 'v3', true, true, 168
)
on conflict do nothing;

-- Synthetic approvals for demo (no auth users required)
-- These rows use placeholder memberships only after users exist; skipped here safely.

insert into dreampulse.audit_events (organization_id, action, target_type, metadata)
values (
  '11111111-1111-1111-1111-111111111111',
  'bootstrap.completed',
  'schema',
  jsonb_build_object('schema', 'dreampulse', 'note', 'Run auth user seed next')
);

-- ---------------------------------------------------------------------------
-- Post-auth seed helper (call after creating users in Auth)
-- Example:
--   select dreampulse.seed_member('user-uuid', 'Aisha Khan', 'owner', 'Front desk', 'Owner · Admin');
-- ---------------------------------------------------------------------------
create or replace function dreampulse.seed_member(
  p_user_id uuid,
  p_full_name text,
  p_role dreampulse.org_role,
  p_department text default null,
  p_title text default null
)
returns uuid
language plpgsql
security definer
set search_path = dreampulse, public
as $$
declare
  v_membership_id uuid;
  v_org uuid := '11111111-1111-1111-1111-111111111111';
begin
  insert into dreampulse.profiles (id, full_name)
  values (p_user_id, p_full_name)
  on conflict (id) do update set full_name = excluded.full_name, updated_at = now();

  insert into dreampulse.organization_memberships (
    organization_id, user_id, role, department, title, is_active
  ) values (
    v_org, p_user_id, p_role, p_department, p_title, true
  )
  on conflict (organization_id, user_id) do update
    set role = excluded.role,
        department = excluded.department,
        title = excluded.title,
        is_active = true
  returning id into v_membership_id;

  insert into dreampulse.member_live_status (
    membership_id, organization_id, status, last_pulse_at, updated_at
  ) values (
    v_membership_id, v_org, 'offline', now(), now()
  )
  on conflict (membership_id) do nothing;

  return v_membership_id;
end;
$$;

revoke all on function dreampulse.seed_member(uuid, text, dreampulse.org_role, text, text) from public;
grant execute on function dreampulse.seed_member(uuid, text, dreampulse.org_role, text, text) to service_role;

notify pgrst, 'reload schema';

-- =============================================================================
-- DreamPulse seed: 25 headcount (superadmin / admin / manager / employee)
-- Run AFTER full_bootstrap.sql in Supabase SQL Editor.
-- Creates auth.users + identities + dreampulse profiles/memberships/live status.
-- Default password for ALL demo users: DreamPulse!2026
-- =============================================================================

create extension if not exists pgcrypto;

do $$
declare
  v_org uuid := '11111111-1111-1111-1111-111111111111';
  v_instance uuid := '00000000-0000-0000-0000-000000000000';
  r record;
  v_user_id uuid;
  v_membership_id uuid;
  v_pw text := crypt('DreamPulse!2026', gen_salt('bf'));
begin
  if not exists (select 1 from dreampulse.organizations where id = v_org) then
    raise exception 'Run full_bootstrap.sql first (org missing)';
  end if;

  for r in
    select * from (values
      -- superadmin / owners / admins / managers / employees (25)
      ('aisha.khan@dreamstays.demo', 'Aisha Khan', 'superadmin'::dreampulse.org_role, 'Front desk', 'Owner · Superadmin'),
      ('omar.hassan@dreamstays.demo', 'Omar Hassan', 'admin'::dreampulse.org_role, 'Finance & ops', 'Org Admin'),
      ('sara.malik@dreamstays.demo', 'Sara Malik', 'admin'::dreampulse.org_role, 'Guest support', 'Ops Admin'),
      ('noah.bennett@dreamstays.demo', 'Noah Bennett', 'manager'::dreampulse.org_role, 'Front desk', 'Front desk Manager'),
      ('mia.chen@dreamstays.demo', 'Mia Chen', 'manager'::dreampulse.org_role, 'Guest support', 'Support Manager'),
      ('amara.okafor@dreamstays.demo', 'Amara Okafor', 'employee'::dreampulse.org_role, 'Front desk', 'Concierge'),
      ('daniel.reyes@dreamstays.demo', 'Daniel Reyes', 'employee'::dreampulse.org_role, 'Guest support', 'Messaging Specialist'),
      ('priya.nair@dreamstays.demo', 'Priya Nair', 'employee'::dreampulse.org_role, 'Finance & ops', 'Owner Reporting'),
      ('lucas.meyer@dreamstays.demo', 'Lucas Meyer', 'employee'::dreampulse.org_role, 'Guest support', 'Night Support'),
      ('hana.sato@dreamstays.demo', 'Hana Sato', 'employee'::dreampulse.org_role, 'Onboarding', 'Onboarding Specialist'),
      ('elena.volkova@dreamstays.demo', 'Elena Volkova', 'employee'::dreampulse.org_role, 'Housekeeping ops', 'Ops Coordinator'),
      ('james.okoro@dreamstays.demo', 'James Okoro', 'employee'::dreampulse.org_role, 'Front desk', 'Check-in Agent'),
      ('sofia.alvarez@dreamstays.demo', 'Sofia Alvarez', 'employee'::dreampulse.org_role, 'Guest support', 'Chat Agent'),
      ('wei.zhang@dreamstays.demo', 'Wei Zhang', 'employee'::dreampulse.org_role, 'Finance & ops', 'Billing Analyst'),
      ('fatima.rahman@dreamstays.demo', 'Fatima Rahman', 'employee'::dreampulse.org_role, 'Onboarding', 'Property Onboarding'),
      ('marcus.lee@dreamstays.demo', 'Marcus Lee', 'employee'::dreampulse.org_role, 'Front desk', 'Lobby Host'),
      ('nina.petrov@dreamstays.demo', 'Nina Petrov', 'employee'::dreampulse.org_role, 'Guest support', 'Escalations'),
      ('carlos.mendez@dreamstays.demo', 'Carlos Mendez', 'manager'::dreampulse.org_role, 'Housekeeping ops', 'HK Manager'),
      ('yasmin.farooq@dreamstays.demo', 'Yasmin Farooq', 'employee'::dreampulse.org_role, 'Finance & ops', 'Payroll Liaison'),
      ('ethan.brooks@dreamstays.demo', 'Ethan Brooks', 'employee'::dreampulse.org_role, 'Guest support', 'Channel Sync'),
      ('lara.novak@dreamstays.demo', 'Lara Novak', 'employee'::dreampulse.org_role, 'Onboarding', 'Listing QA'),
      ('kevin.nguyen@dreamstays.demo', 'Kevin Nguyen', 'employee'::dreampulse.org_role, 'Front desk', 'Late Check-in'),
      ('isabella.rossi@dreamstays.demo', 'Isabella Rossi', 'employee'::dreampulse.org_role, 'Housekeeping ops', 'Turnover Desk'),
      ('david.kim@dreamstays.demo', 'David Kim', 'employee'::dreampulse.org_role, 'Guest support', 'VIP Desk'),
      ('zara.ahmed@dreamstays.demo', 'Zara Ahmed', 'employee'::dreampulse.org_role, 'Finance & ops', 'Audit Support')
    ) as t(email, full_name, role, department, title)
  loop
    select id into v_user_id from auth.users where email = r.email;
    if v_user_id is null then
      v_user_id := gen_random_uuid();
      insert into auth.users (
        instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, email_change, email_change_token_new, recovery_token
      ) values (
        v_instance, v_user_id, 'authenticated', 'authenticated', r.email, v_pw, now(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('full_name', r.full_name),
        now(), now(), '', '', '', ''
      );

      insert into auth.identities (
        id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
      ) values (
        v_user_id, v_user_id,
        jsonb_build_object('sub', v_user_id::text, 'email', r.email),
        'email', r.email, now(), now(), now()
      );
    end if;

    v_membership_id := dreampulse.seed_member(v_user_id, r.full_name, r.role, r.department, r.title);

    -- seed varied live statuses for dashboard realism
    update dreampulse.member_live_status mls
    set
      status = (array['working','working','working','on_break','auto_break','offline','on_leave']::dreampulse.pulse_status[])[1 + (abs(hashtext(r.email)) % 7)],
      interaction_pct = 40 + (abs(hashtext(r.email)) % 60),
      last_pulse_at = now() - ((abs(hashtext(r.email)) % 12) || ' minutes')::interval,
      last_source = 'desktop_heartbeat',
      updated_at = now()
    where mls.membership_id = v_membership_id;

    insert into dreampulse.realtime_pulses (
      organization_id, membership_id, pulse_at, pulse_source, status, interaction_pct
    )
    select
      v_org,
      v_membership_id,
      now() - (g || ' hours')::interval,
      'desktop_heartbeat'::dreampulse.pulse_source,
      (case when g % 5 = 0 then 'on_break' else 'working' end)::dreampulse.pulse_status,
      50 + (g * 3)
    from generate_series(0, 8) g
    where not exists (
      select 1 from dreampulse.realtime_pulses p
      where p.membership_id = v_membership_id
        and p.pulse_at > now() - interval '10 hours'
      limit 1
    );
  end loop;
end $$;

-- Open approvals for managers/admins
insert into dreampulse.approvals (organization_id, membership_id, approval_type, status, detail)
select
  m.organization_id,
  m.id,
  'time_correction',
  'open',
  p.full_name || ' requests +18m correction for idle gap'
from dreampulse.organization_memberships m
join dreampulse.profiles p on p.id = m.user_id
where m.organization_id = '11111111-1111-1111-1111-111111111111'
  and m.role = 'employee'
limit 5
on conflict do nothing;

-- Platform settings + contact requests (also migrations/20251205210000_*)
create table if not exists dreampulse.platform_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table dreampulse.platform_settings enable row level security;

create table if not exists dreampulse.contact_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  status text not null default 'new'
    check (status in ('new', 'read', 'replied', 'spam', 'archived')),
  full_name text not null,
  email text not null,
  company text,
  phone text,
  team_size text,
  plan_interest text,
  message text not null,
  source text not null default 'pricing',
  page_path text,
  user_agent text,
  ip_hash text,
  honeypot_hit boolean not null default false,
  notified_at timestamptz,
  notes text
);
alter table dreampulse.contact_requests enable row level security;

insert into dreampulse.platform_settings (key, value)
values ('contact_notify_email', '{"email":""}'::jsonb)
on conflict (key) do nothing;

notify pgrst, 'reload schema';

