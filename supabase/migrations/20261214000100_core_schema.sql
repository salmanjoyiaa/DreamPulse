-- DreamPulse v1 core schema.
-- Every tenant table carries company_id and seed_batch_id. RLS is enabled in the next migration.

create extension if not exists pgcrypto with schema extensions;

create schema if not exists dreampulse;
create schema if not exists dreampulse_private;

comment on schema dreampulse is 'DreamPulse application data (exposed through the API, guarded by RLS).';
comment on schema dreampulse_private is 'DreamPulse internal helpers (never exposed through the API).';

-- ---------------------------------------------------------------------------
-- Platform
-- ---------------------------------------------------------------------------
create table dreampulse.seed_batches (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  status text not null default 'loading' check (status in ('loading', 'loaded', 'deleting', 'deleted', 'failed')),
  counts jsonb not null default '{}'::jsonb,
  storage_paths text[] not null default '{}',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table dreampulse.plans (
  id text primary key check (id in ('basic', 'pro', 'enterprise')),
  name text not null,
  price_per_seat_cents integer not null check (price_per_seat_cents >= 0),
  summary text not null,
  features text[] not null default '{}',
  sort_order smallint not null default 0
);

create table dreampulse.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table dreampulse.companies (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$'),
  name text not null check (length(trim(name)) between 2 and 120),
  timezone text not null default 'UTC',
  region text not null default 'eu-central',
  plan_id text not null default 'pro' references dreampulse.plans(id),
  seat_limit integer not null default 25 check (seat_limit between 1 and 100000),
  billing text not null default 'monthly_invoice' check (billing in ('monthly_invoice', 'annual_invoice', 'card')),
  status text not null default 'active' check (status in ('onboarding', 'active', 'suspended', 'archived')),
  require_mfa boolean not null default true,
  storage_limit_gb integer not null default 25,
  created_at timestamptz not null default now(),
  seed_batch_id uuid references dreampulse.seed_batches(id)
);

create table dreampulse.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (length(trim(full_name)) between 1 and 120),
  email text,
  username text,
  avatar_url text,
  timezone text,
  must_change_password boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  seed_batch_id uuid references dreampulse.seed_batches(id)
);

create table dreampulse.departments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  created_at timestamptz not null default now(),
  seed_batch_id uuid references dreampulse.seed_batches(id),
  unique (company_id, name)
);

create table dreampulse.memberships (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  user_id uuid not null references dreampulse.profiles(id) on delete cascade,
  role text not null default 'employee' check (role in ('admin', 'employee')),
  is_owner boolean not null default false,
  title text,
  username text not null check (username ~ '^[a-z0-9][a-z0-9._-]{1,38}[a-z0-9]$'),
  department_id uuid references dreampulse.departments(id) on delete set null,
  status text not null default 'active' check (status in ('invited', 'active', 'deactivated')),
  track_apps boolean not null default true,
  joined_at timestamptz not null default now(),
  deactivated_at timestamptz,
  seed_batch_id uuid references dreampulse.seed_batches(id),
  unique (company_id, user_id),
  unique (company_id, username)
);
create index memberships_user_idx on dreampulse.memberships (user_id) where status = 'active';

create table dreampulse.teams (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  description text,
  lead_user_id uuid references dreampulse.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  seed_batch_id uuid references dreampulse.seed_batches(id),
  unique (company_id, name)
);

create table dreampulse.team_members (
  team_id uuid not null references dreampulse.teams(id) on delete cascade,
  user_id uuid not null references dreampulse.profiles(id) on delete cascade,
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  created_at timestamptz not null default now(),
  seed_batch_id uuid references dreampulse.seed_batches(id),
  primary key (team_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Scheduling
-- ---------------------------------------------------------------------------
create table dreampulse.shifts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  name text not null,
  department_id uuid references dreampulse.departments(id) on delete set null,
  starts_at time not null,
  ends_at time not null,
  break_minutes integer not null default 60 check (break_minutes between 0 and 240),
  weekdays smallint[] not null default '{1,2,3,4,5}' check (weekdays <@ '{0,1,2,3,4,5,6}'::smallint[]),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  seed_batch_id uuid references dreampulse.seed_batches(id),
  unique (company_id, name)
);

create table dreampulse.shift_assignments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  user_id uuid not null references dreampulse.profiles(id) on delete cascade,
  shift_id uuid not null references dreampulse.shifts(id) on delete cascade,
  effective_from date not null default current_date,
  effective_to date,
  created_at timestamptz not null default now(),
  seed_batch_id uuid references dreampulse.seed_batches(id),
  check (effective_to is null or effective_to >= effective_from)
);
create index shift_assignments_user_idx on dreampulse.shift_assignments (company_id, user_id, effective_from desc);

create table dreampulse.shift_swaps (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  user_id uuid not null references dreampulse.profiles(id) on delete cascade,
  counterpart_user_id uuid not null references dreampulse.profiles(id) on delete cascade,
  shift_date date not null,
  note text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'cancelled')),
  reviewer_id uuid references dreampulse.profiles(id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  seed_batch_id uuid references dreampulse.seed_batches(id),
  check (user_id <> counterpart_user_id)
);

-- ---------------------------------------------------------------------------
-- Projects
-- ---------------------------------------------------------------------------
create table dreampulse.projects (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  code text not null check (code ~ '^[A-Z0-9][A-Z0-9-]{0,15}$'),
  name text not null check (length(trim(name)) between 1 and 120),
  color text not null default '#FA6436' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  owner_user_id uuid references dreampulse.profiles(id) on delete set null,
  team_id uuid references dreampulse.teams(id) on delete set null,
  budget_hours integer check (budget_hours is null or budget_hours > 0),
  due_on date,
  billable boolean not null default false,
  allow_unassigned boolean not null default false,
  status text not null default 'active' check (status in ('active', 'paused', 'archived')),
  created_at timestamptz not null default now(),
  seed_batch_id uuid references dreampulse.seed_batches(id),
  unique (company_id, code)
);

create table dreampulse.project_assignments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  project_id uuid not null references dreampulse.projects(id) on delete cascade,
  user_id uuid references dreampulse.profiles(id) on delete cascade,
  team_id uuid references dreampulse.teams(id) on delete cascade,
  created_at timestamptz not null default now(),
  seed_batch_id uuid references dreampulse.seed_batches(id),
  check ((user_id is null) <> (team_id is null))
);
create unique index project_assignments_user_uidx on dreampulse.project_assignments (project_id, user_id) where user_id is not null;
create unique index project_assignments_team_uidx on dreampulse.project_assignments (project_id, team_id) where team_id is not null;

-- ---------------------------------------------------------------------------
-- Devices and policies
-- ---------------------------------------------------------------------------
create table dreampulse.devices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  user_id uuid not null references dreampulse.profiles(id) on delete cascade,
  name text not null,
  os text not null check (os in ('macos', 'windows', 'linux')),
  os_version text,
  app_version text,
  ownership text not null default 'company' check (ownership in ('company', 'personal')),
  status text not null default 'pending' check (status in ('pending', 'active', 'revoked')),
  fingerprint text not null,
  enrolled_at timestamptz not null default now(),
  approved_at timestamptz,
  revoked_at timestamptz,
  last_heartbeat_at timestamptz,
  seed_batch_id uuid references dreampulse.seed_batches(id),
  unique (company_id, user_id, fingerprint)
);

create table dreampulse.device_heartbeats (
  id bigint generated always as identity primary key,
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  device_id uuid not null references dreampulse.devices(id) on delete cascade,
  user_id uuid not null references dreampulse.profiles(id) on delete cascade,
  at timestamptz not null default now(),
  status text not null,
  app_version text,
  queue_depth integer not null default 0,
  seed_batch_id uuid references dreampulse.seed_batches(id)
);
create index device_heartbeats_device_idx on dreampulse.device_heartbeats (device_id, at desc);

create table dreampulse.capture_policies (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  version integer not null check (version > 0),
  status text not null default 'draft' check (status in ('draft', 'pending_approval', 'active', 'retired', 'rejected')),
  idle_warning_seconds integer not null default 240 check (idle_warning_seconds between 60 and 3600),
  auto_break_seconds integer not null default 300 check (auto_break_seconds between 120 and 7200),
  auto_resume boolean not null default true,
  backdate_idle boolean not null default false,
  pause_on_lock boolean not null default true,
  screenshots_enabled boolean not null default false,
  capture_interval_minutes integer not null default 5 check (capture_interval_minutes in (1, 5, 10, 15)),
  retention_days integer not null default 7 check (retention_days between 1 and 30),
  blur_by_default boolean not null default true,
  skip_private_windows boolean not null default true,
  track_apps boolean not null default true,
  track_websites boolean not null default true,
  work_window_only boolean not null default true,
  require_acknowledgement boolean not null default true,
  notify_on_admin_view boolean not null default true,
  created_by uuid references dreampulse.profiles(id) on delete set null,
  submitted_at timestamptz,
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  activated_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  seed_batch_id uuid references dreampulse.seed_batches(id),
  unique (company_id, version),
  check (auto_break_seconds > idle_warning_seconds)
);
create unique index capture_policies_one_active on dreampulse.capture_policies (company_id) where status = 'active';
create unique index capture_policies_one_draft on dreampulse.capture_policies (company_id) where status in ('draft', 'pending_approval');

create table dreampulse.policy_acknowledgements (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  policy_id uuid not null references dreampulse.capture_policies(id) on delete cascade,
  user_id uuid not null references dreampulse.profiles(id) on delete cascade,
  acknowledged_at timestamptz not null default now(),
  seed_batch_id uuid references dreampulse.seed_batches(id),
  unique (policy_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Time
-- ---------------------------------------------------------------------------
create table dreampulse.time_entries (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  user_id uuid not null references dreampulse.profiles(id) on delete cascade,
  project_id uuid references dreampulse.projects(id) on delete set null,
  device_id uuid references dreampulse.devices(id) on delete set null,
  kind text not null check (kind in ('work', 'break', 'auto_break', 'idle')),
  started_at timestamptz not null,
  ended_at timestamptz,
  source text not null default 'desktop' check (source in ('desktop', 'web', 'correction', 'system')),
  correction_id uuid,
  created_at timestamptz not null default now(),
  seed_batch_id uuid references dreampulse.seed_batches(id),
  check (ended_at is null or ended_at >= started_at)
);
create index time_entries_company_user_started_idx on dreampulse.time_entries (company_id, user_id, started_at);
create index time_entries_company_started_idx on dreampulse.time_entries (company_id, started_at);
create index time_entries_project_idx on dreampulse.time_entries (project_id, started_at) where project_id is not null;
create unique index time_entries_one_open on dreampulse.time_entries (user_id) where ended_at is null;

create table dreampulse.breaks (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  user_id uuid not null references dreampulse.profiles(id) on delete cascade,
  time_entry_id uuid references dreampulse.time_entries(id) on delete cascade,
  kind text not null check (kind in ('manual', 'auto')),
  started_at timestamptz not null,
  ended_at timestamptz,
  seed_batch_id uuid references dreampulse.seed_batches(id)
);
create index breaks_company_user_started_idx on dreampulse.breaks (company_id, user_id, started_at);

create table dreampulse.attendance_days (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  user_id uuid not null references dreampulse.profiles(id) on delete cascade,
  work_date date not null,
  first_in timestamptz,
  last_out timestamptz,
  work_seconds integer not null default 0,
  logged_seconds integer not null default 0,
  break_seconds integer not null default 0,
  idle_seconds integer not null default 0,
  goal_seconds integer not null default 27000,
  scheduled_start timestamptz,
  late_minutes integer not null default 0,
  status text not null default 'in_progress'
    check (status in ('in_progress', 'complete', 'missing_clock_out', 'absent', 'leave', 'off')),
  updated_at timestamptz not null default now(),
  seed_batch_id uuid references dreampulse.seed_batches(id),
  unique (company_id, user_id, work_date)
);
create index attendance_days_company_date_idx on dreampulse.attendance_days (company_id, work_date);

create table dreampulse.time_corrections (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  user_id uuid not null references dreampulse.profiles(id) on delete cascade,
  work_date date not null,
  kind text not null check (kind in ('missing_clock_out', 'add_time', 'change_project', 'overtime')),
  started_at timestamptz,
  ended_at timestamptz,
  project_id uuid references dreampulse.projects(id) on delete set null,
  time_entry_id uuid references dreampulse.time_entries(id) on delete set null,
  minutes integer,
  reason text not null check (length(trim(reason)) between 3 and 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'cancelled')),
  reviewer_id uuid references dreampulse.profiles(id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  seed_batch_id uuid references dreampulse.seed_batches(id),
  check (ended_at is null or started_at is null or ended_at > started_at)
);
create index time_corrections_company_status_idx on dreampulse.time_corrections (company_id, status, created_at desc);

alter table dreampulse.time_entries
  add constraint time_entries_correction_fk foreign key (correction_id)
  references dreampulse.time_corrections(id) on delete set null;

-- ---------------------------------------------------------------------------
-- Leave
-- ---------------------------------------------------------------------------
create table dreampulse.leave_types (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  name text not null,
  color text not null default '#FAAC36' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  paid boolean not null default true,
  annual_days numeric(5, 1) not null default 0 check (annual_days >= 0),
  notice_days integer not null default 0 check (notice_days >= 0),
  carry_over_days numeric(5, 1) not null default 0 check (carry_over_days >= 0),
  is_active boolean not null default true,
  seed_batch_id uuid references dreampulse.seed_batches(id),
  unique (company_id, name)
);

create table dreampulse.leave_balances (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  user_id uuid not null references dreampulse.profiles(id) on delete cascade,
  leave_type_id uuid not null references dreampulse.leave_types(id) on delete cascade,
  year integer not null check (year between 2000 and 2100),
  entitled_days numeric(5, 1) not null default 0,
  used_days numeric(5, 1) not null default 0,
  seed_batch_id uuid references dreampulse.seed_batches(id),
  unique (user_id, leave_type_id, year)
);

create table dreampulse.leave_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  user_id uuid not null references dreampulse.profiles(id) on delete cascade,
  leave_type_id uuid not null references dreampulse.leave_types(id) on delete restrict,
  starts_on date not null,
  ends_on date not null,
  half_day boolean not null default false,
  days numeric(5, 1) not null check (days > 0),
  reason text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'cancelled')),
  reviewer_id uuid references dreampulse.profiles(id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  seed_batch_id uuid references dreampulse.seed_batches(id),
  check (ends_on >= starts_on),
  check (not half_day or starts_on = ends_on)
);
create index leave_requests_company_idx on dreampulse.leave_requests (company_id, status, starts_on);

create table dreampulse.holidays (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  on_date date not null,
  name text not null,
  seed_batch_id uuid references dreampulse.seed_batches(id),
  unique (company_id, on_date)
);

-- ---------------------------------------------------------------------------
-- Captures and activity
-- ---------------------------------------------------------------------------
create table dreampulse.captures (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  user_id uuid not null references dreampulse.profiles(id) on delete cascade,
  device_id uuid references dreampulse.devices(id) on delete set null,
  project_id uuid references dreampulse.projects(id) on delete set null,
  policy_id uuid references dreampulse.capture_policies(id) on delete set null,
  captured_at timestamptz not null,
  slot integer,
  storage_path text,
  skipped_reason text check (skipped_reason in ('private_window', 'outside_work_window', 'on_break', 'paused')),
  app_name text,
  domain text,
  width integer,
  height integer,
  bytes integer,
  flagged boolean not null default false,
  flag_reason text,
  flagged_by uuid references dreampulse.profiles(id) on delete set null,
  expires_at timestamptz not null,
  deleted_at timestamptz,
  delete_reason text,
  created_at timestamptz not null default now(),
  seed_batch_id uuid references dreampulse.seed_batches(id),
  check ((storage_path is null) or (skipped_reason is null)),
  check (expires_at > captured_at and expires_at <= captured_at + interval '30 days')
);
create index captures_company_user_captured_idx on dreampulse.captures (company_id, user_id, captured_at);
create index captures_company_captured_idx on dreampulse.captures (company_id, captured_at desc);
create index captures_expires_idx on dreampulse.captures (expires_at) where deleted_at is null;

create table dreampulse.activity_samples (
  id bigint generated always as identity primary key,
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  user_id uuid not null references dreampulse.profiles(id) on delete cascade,
  device_id uuid references dreampulse.devices(id) on delete set null,
  started_at timestamptz not null,
  seconds integer not null check (seconds between 1 and 3600),
  active_seconds integer not null check (active_seconds >= 0),
  seed_batch_id uuid references dreampulse.seed_batches(id),
  check (active_seconds <= seconds)
);
create index activity_samples_company_user_started_idx on dreampulse.activity_samples (company_id, user_id, started_at);

create table dreampulse.app_rules (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  kind text not null check (kind in ('app', 'site')),
  pattern text not null,
  category text not null check (category in ('work', 'neutral', 'unclassified')),
  created_at timestamptz not null default now(),
  seed_batch_id uuid references dreampulse.seed_batches(id),
  unique (company_id, kind, pattern)
);

create table dreampulse.app_usage (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  user_id uuid not null references dreampulse.profiles(id) on delete cascade,
  day date not null,
  hour smallint not null check (hour between 0 and 23),
  app_name text not null,
  project_id uuid references dreampulse.projects(id) on delete set null,
  seconds integer not null check (seconds between 0 and 3600),
  seed_batch_id uuid references dreampulse.seed_batches(id),
  unique (company_id, user_id, day, hour, app_name)
);
create index app_usage_company_day_idx on dreampulse.app_usage (company_id, day);

create table dreampulse.site_usage (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  user_id uuid not null references dreampulse.profiles(id) on delete cascade,
  day date not null,
  hour smallint not null check (hour between 0 and 23),
  domain text not null check (domain !~ '[/?#]'),
  seconds integer not null check (seconds between 0 and 3600),
  seed_batch_id uuid references dreampulse.seed_batches(id),
  unique (company_id, user_id, day, hour, domain)
);
create index site_usage_company_day_idx on dreampulse.site_usage (company_id, day);

create table dreampulse.live_status (
  user_id uuid not null references dreampulse.profiles(id) on delete cascade,
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  status text not null default 'not_started'
    check (status in ('working', 'on_break', 'auto_break', 'idle', 'not_started', 'offline', 'on_leave')),
  project_id uuid references dreampulse.projects(id) on delete set null,
  device_id uuid references dreampulse.devices(id) on delete set null,
  since timestamptz not null default now(),
  last_heartbeat_at timestamptz,
  seed_batch_id uuid references dreampulse.seed_batches(id),
  primary key (company_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Requests, invites, provisioning
-- ---------------------------------------------------------------------------
create table dreampulse.privacy_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  user_id uuid not null references dreampulse.profiles(id) on delete cascade,
  kind text not null check (kind in ('capture_delete', 'data_export', 'data_delete')),
  capture_id uuid references dreampulse.captures(id) on delete set null,
  reason text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'cancelled')),
  handled_by uuid references auth.users(id) on delete set null,
  handled_at timestamptz,
  response text,
  created_at timestamptz not null default now(),
  seed_batch_id uuid references dreampulse.seed_batches(id)
);

create table dreampulse.invites (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  email text not null,
  full_name text not null,
  role text not null default 'employee' check (role in ('admin', 'employee')),
  token_hash text not null unique,
  invited_by uuid references auth.users(id) on delete set null,
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  seed_batch_id uuid references dreampulse.seed_batches(id)
);

create table dreampulse.provisioning_requests (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  contact_name text not null,
  contact_email text not null,
  seats integer not null check (seats > 0),
  plan_id text not null default 'pro' references dreampulse.plans(id),
  source text not null check (source in ('owner_invite', 'sales', 'demo_form', 'self_serve')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'expired')),
  company_id uuid references dreampulse.companies(id) on delete set null,
  handled_by uuid references auth.users(id) on delete set null,
  handled_at timestamptz,
  created_at timestamptz not null default now(),
  seed_batch_id uuid references dreampulse.seed_batches(id)
);

create table dreampulse.demo_requests (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null,
  company text not null,
  team_size text not null,
  message text,
  created_at timestamptz not null default now(),
  ip_hash text
);

-- ---------------------------------------------------------------------------
-- Audit, jobs, retention
-- ---------------------------------------------------------------------------
create table dreampulse.audit_log (
  id bigint generated always as identity primary key,
  company_id uuid, -- no FK: the log must outlive the company it describes
  actor_user_id uuid,
  actor_label text not null,
  action text not null,
  target_type text,
  target_id text,
  subject_user_id uuid,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_company_created_idx on dreampulse.audit_log (company_id, created_at desc);
create index audit_log_subject_idx on dreampulse.audit_log (subject_user_id, created_at desc) where subject_user_id is not null;

create table dreampulse.jobs (
  id text primary key,
  description text not null,
  schedule text not null,
  last_run_at timestamptz,
  last_status text check (last_status in ('ok', 'failed', 'running', 'retrying')),
  last_error text,
  next_run_at timestamptz,
  attempts integer not null default 0
);

create table dreampulse.retention_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running' check (status in ('running', 'ok', 'failed')),
  captures_deleted integer not null default 0,
  objects_deleted integer not null default 0,
  bytes_freed bigint not null default 0,
  error text,
  triggered_by text not null default 'schedule'
);

-- Seed batch markers for platform rows that are not tenant-owned.
alter table dreampulse.platform_admins add column seed_batch_id uuid references dreampulse.seed_batches(id);
alter table dreampulse.audit_log add column seed_batch_id uuid references dreampulse.seed_batches(id);
alter table dreampulse.retention_runs add column seed_batch_id uuid references dreampulse.seed_batches(id);

-- updated_at maintenance
create or replace function dreampulse_private.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_touch before update on dreampulse.profiles
for each row execute function dreampulse_private.touch_updated_at();
