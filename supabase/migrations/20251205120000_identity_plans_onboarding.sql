-- DreamPulse: identity, gender, onboarding, plans (no billing), teams
create schema if not exists dreampulse;

do $$ begin
  create type dreampulse.gender as enum ('male', 'female', 'prefer_not_to_say');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type dreampulse.plan_tier as enum ('basic', 'pro', 'enterprise');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type dreampulse.org_status as enum ('active', 'suspended', 'onboarding');
exception when duplicate_object then null;
end $$;

alter table dreampulse.profiles
  add column if not exists gender dreampulse.gender,
  add column if not exists avatar_path text,
  add column if not exists onboarding_complete boolean not null default false,
  add column if not exists profile_completed_at timestamptz;

alter table dreampulse.organizations
  add column if not exists slug text,
  add column if not exists plan_tier dreampulse.plan_tier not null default 'basic',
  add column if not exists status dreampulse.org_status not null default 'active',
  add column if not exists employee_limit int not null default 50,
  add column if not exists storage_limit_gb numeric not null default 10;

create unique index if not exists organizations_slug_uidx
  on dreampulse.organizations (slug)
  where slug is not null;

create table if not exists dreampulse.plan_entitlements (
  plan_tier dreampulse.plan_tier not null,
  feature_key text not null,
  enabled boolean not null default true,
  primary key (plan_tier, feature_key)
);

insert into dreampulse.plan_entitlements (plan_tier, feature_key, enabled) values
  ('basic', 'attendance', true),
  ('basic', 'breaks', true),
  ('basic', 'basic_shifts', true),
  ('basic', 'basic_reports', true),
  ('pro', 'attendance', true),
  ('pro', 'breaks', true),
  ('pro', 'basic_shifts', true),
  ('pro', 'basic_reports', true),
  ('pro', 'projects', true),
  ('pro', 'screenshots', true),
  ('pro', 'activity_summaries', true),
  ('pro', 'advanced_shifts', true),
  ('pro', 'approvals', true),
  ('pro', 'advanced_reports', true),
  ('enterprise', 'attendance', true),
  ('enterprise', 'breaks', true),
  ('enterprise', 'basic_shifts', true),
  ('enterprise', 'basic_reports', true),
  ('enterprise', 'projects', true),
  ('enterprise', 'screenshots', true),
  ('enterprise', 'activity_summaries', true),
  ('enterprise', 'advanced_shifts', true),
  ('enterprise', 'approvals', true),
  ('enterprise', 'advanced_reports', true),
  ('enterprise', 'advanced_permissions', true),
  ('enterprise', 'advanced_audit', true),
  ('enterprise', 'integrations', true)
on conflict do nothing;

create table if not exists dreampulse.teams (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references dreampulse.organizations(id) on delete cascade,
  department_id uuid references dreampulse.departments(id) on delete set null,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists dreampulse.team_memberships (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references dreampulse.teams(id) on delete cascade,
  membership_id uuid not null references dreampulse.organization_memberships(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (team_id, membership_id)
);

create table if not exists dreampulse.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references dreampulse.organizations(id) on delete cascade,
  email text not null,
  role text not null default 'employee',
  token text not null unique,
  invited_by uuid references auth.users(id),
  accepted_at timestamptz,
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now()
);

alter table dreampulse.teams enable row level security;
alter table dreampulse.team_memberships enable row level security;
alter table dreampulse.organization_invitations enable row level security;
alter table dreampulse.plan_entitlements enable row level security;

-- Platform superadmins table (outside org membership)
create table if not exists dreampulse.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table dreampulse.platform_admins enable row level security;

create or replace function dreampulse.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = dreampulse, public
as $$
  select exists (
    select 1 from dreampulse.platform_admins pa where pa.user_id = auth.uid()
  );
$$;

grant execute on function dreampulse.is_platform_admin() to authenticated;

update dreampulse.organizations
set slug = coalesce(slug, 'dream-stays'),
    plan_tier = coalesce(plan_tier, 'enterprise')
where id = '11111111-1111-1111-1111-111111111111';
