-- Live org platform: RPC wrappers, teams/depts RLS, reporting, screenshots bucket

-- ---------------------------------------------------------------------------
-- Public RPC wrappers (clients call dp_*)
-- ---------------------------------------------------------------------------
create or replace function public.dp_push_pulse(
  p_org_id uuid,
  p_status text,
  p_source text,
  p_interaction_pct integer default null,
  p_project_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = dreampulse, public
as $$
begin
  return dreampulse.push_pulse(
    p_org_id,
    p_status::dreampulse.pulse_status,
    p_source::dreampulse.pulse_source,
    p_interaction_pct,
    p_project_id
  );
end;
$$;

create or replace function public.dp_clock_in(
  p_org_id uuid,
  p_device_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = dreampulse, public
as $$
begin
  return dreampulse.clock_in(p_org_id, p_device_id);
end;
$$;

create or replace function public.dp_transition_attendance(
  p_org_id uuid,
  p_action text,
  p_project_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = dreampulse, public
as $$
begin
  return dreampulse.transition_attendance(p_org_id, p_action, p_project_id);
end;
$$;

create or replace function public.dp_live_board()
returns table (
  membership_id uuid,
  status text,
  full_name text,
  role text,
  project_name text,
  organization_id uuid,
  last_pulse_at timestamptz
)
language sql
security definer
set search_path = dreampulse, public
as $$
  select
    mls.membership_id,
    mls.status::text,
    coalesce(p.full_name, 'Unknown member') as full_name,
    m.role::text,
    pr.name as project_name,
    mls.organization_id,
    mls.last_pulse_at
  from dreampulse.member_live_status mls
  join dreampulse.organization_memberships m on m.id = mls.membership_id
  left join dreampulse.profiles p on p.id = m.user_id
  left join dreampulse.projects pr on pr.id = mls.current_project_id
  where m.is_active = true
  order by mls.updated_at desc
  limit 200;
$$;

grant execute on function public.dp_push_pulse(uuid, text, text, integer, uuid) to authenticated, service_role, anon;
grant execute on function public.dp_clock_in(uuid, uuid) to authenticated, service_role;
grant execute on function public.dp_transition_attendance(uuid, text, uuid) to authenticated, service_role;
grant execute on function public.dp_live_board() to authenticated, service_role, anon;

-- ---------------------------------------------------------------------------
-- Memberships: department_id FK
-- ---------------------------------------------------------------------------
alter table dreampulse.organization_memberships
  add column if not exists department_id uuid references dreampulse.departments(id) on delete set null;

update dreampulse.organization_memberships m
set department_id = d.id
from dreampulse.departments d
where m.department_id is null
  and m.department is not null
  and d.organization_id = m.organization_id
  and lower(d.name) = lower(m.department);

-- ---------------------------------------------------------------------------
-- Teams: unique name, optional manager
-- ---------------------------------------------------------------------------
alter table dreampulse.teams
  add column if not exists manager_membership_id uuid
    references dreampulse.organization_memberships(id) on delete set null;

create unique index if not exists teams_org_name_uidx
  on dreampulse.teams (organization_id, lower(name));

alter table dreampulse.teams enable row level security;
alter table dreampulse.team_memberships enable row level security;
alter table dreampulse.departments enable row level security;

drop policy if exists teams_select on dreampulse.teams;
create policy teams_select on dreampulse.teams for select to authenticated
using (
  exists (
    select 1 from dreampulse.organization_memberships om
    where om.organization_id = teams.organization_id
      and om.user_id = auth.uid()
      and om.is_active
  )
);

drop policy if exists teams_write on dreampulse.teams;
create policy teams_write on dreampulse.teams for all to authenticated
using (dreampulse.has_org_role(organization_id, array['superadmin','owner','admin','manager']::dreampulse.org_role[]))
with check (dreampulse.has_org_role(organization_id, array['superadmin','owner','admin','manager']::dreampulse.org_role[]));

drop policy if exists team_memberships_select on dreampulse.team_memberships;
create policy team_memberships_select on dreampulse.team_memberships for select to authenticated
using (
  exists (
    select 1 from dreampulse.teams t
    join dreampulse.organization_memberships om on om.organization_id = t.organization_id
    where t.id = team_memberships.team_id
      and om.user_id = auth.uid()
      and om.is_active
  )
);

drop policy if exists team_memberships_write on dreampulse.team_memberships;
create policy team_memberships_write on dreampulse.team_memberships for all to authenticated
using (
  exists (
    select 1 from dreampulse.teams t
    where t.id = team_memberships.team_id
      and dreampulse.has_org_role(t.organization_id, array['superadmin','owner','admin','manager']::dreampulse.org_role[])
  )
)
with check (
  exists (
    select 1 from dreampulse.teams t
    join dreampulse.organization_memberships om on om.id = team_memberships.membership_id
    where t.id = team_memberships.team_id
      and om.organization_id = t.organization_id
      and dreampulse.has_org_role(t.organization_id, array['superadmin','owner','admin','manager']::dreampulse.org_role[])
  )
);

drop policy if exists departments_select on dreampulse.departments;
create policy departments_select on dreampulse.departments for select to authenticated
using (
  exists (
    select 1 from dreampulse.organization_memberships om
    where om.organization_id = departments.organization_id
      and om.user_id = auth.uid()
      and om.is_active
  )
);

drop policy if exists departments_write on dreampulse.departments;
create policy departments_write on dreampulse.departments for all to authenticated
using (dreampulse.has_org_role(organization_id, array['superadmin','owner','admin','manager']::dreampulse.org_role[]))
with check (dreampulse.has_org_role(organization_id, array['superadmin','owner','admin','manager']::dreampulse.org_role[]));

-- ---------------------------------------------------------------------------
-- Reporting relationships
-- ---------------------------------------------------------------------------
create table if not exists dreampulse.reporting_relationships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references dreampulse.organizations(id) on delete cascade,
  manager_membership_id uuid not null references dreampulse.organization_memberships(id) on delete cascade,
  report_membership_id uuid not null references dreampulse.organization_memberships(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (manager_membership_id, report_membership_id),
  check (manager_membership_id <> report_membership_id)
);

create index if not exists reporting_relationships_manager_idx
  on dreampulse.reporting_relationships (manager_membership_id);
create index if not exists reporting_relationships_org_idx
  on dreampulse.reporting_relationships (organization_id);

alter table dreampulse.reporting_relationships enable row level security;

drop policy if exists reporting_select on dreampulse.reporting_relationships;
create policy reporting_select on dreampulse.reporting_relationships for select to authenticated
using (
  exists (
    select 1 from dreampulse.organization_memberships om
    where om.organization_id = reporting_relationships.organization_id
      and om.user_id = auth.uid()
      and om.is_active
  )
);

drop policy if exists reporting_write on dreampulse.reporting_relationships;
create policy reporting_write on dreampulse.reporting_relationships for all to authenticated
using (dreampulse.has_org_role(organization_id, array['superadmin','owner','admin','manager']::dreampulse.org_role[]))
with check (dreampulse.has_org_role(organization_id, array['superadmin','owner','admin','manager']::dreampulse.org_role[]));

-- ---------------------------------------------------------------------------
-- Screenshots storage bucket
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'screenshots',
  'screenshots',
  false,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists screenshots_storage_select on storage.objects;
create policy screenshots_storage_select on storage.objects
for select to authenticated
using (bucket_id = 'screenshots');

drop policy if exists screenshots_storage_insert on storage.objects;
create policy screenshots_storage_insert on storage.objects
for insert to authenticated
with check (bucket_id = 'screenshots');

drop policy if exists screenshots_storage_service on storage.objects;
create policy screenshots_storage_service on storage.objects
for all to service_role
using (bucket_id = 'screenshots')
with check (bucket_id = 'screenshots');

grant select, insert, update, delete on dreampulse.teams to authenticated, service_role;
grant select, insert, update, delete on dreampulse.team_memberships to authenticated, service_role;
grant select, insert, update, delete on dreampulse.departments to authenticated, service_role;
grant select, insert, update, delete on dreampulse.reporting_relationships to authenticated, service_role;
