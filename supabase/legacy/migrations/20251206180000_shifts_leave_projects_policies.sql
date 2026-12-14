-- Shifts, leave requests, project/policy RLS helpers, device uniqueness

create table if not exists dreampulse.shift_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references dreampulse.organizations(id) on delete cascade,
  name text not null,
  department_id uuid references dreampulse.departments(id) on delete set null,
  timezone text not null default 'UTC',
  start_time time not null,
  end_time time not null,
  break_minutes integer not null default 0 check (break_minutes >= 0),
  goal_seconds integer not null default 27000 check (goal_seconds > 0),
  weekday_mask integer not null default 62 check (weekday_mask between 0 and 127),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (organization_id, name)
);

create table if not exists dreampulse.shift_assignments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references dreampulse.organizations(id) on delete cascade,
  membership_id uuid not null references dreampulse.organization_memberships(id) on delete cascade,
  template_id uuid not null references dreampulse.shift_templates(id) on delete cascade,
  effective_from date not null default current_date,
  effective_to date,
  created_at timestamptz not null default now(),
  unique (membership_id, template_id, effective_from)
);

create table if not exists dreampulse.leave_types (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references dreampulse.organizations(id) on delete cascade,
  name text not null,
  paid boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (organization_id, name)
);

create table if not exists dreampulse.leave_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references dreampulse.organizations(id) on delete cascade,
  membership_id uuid not null references dreampulse.organization_memberships(id) on delete cascade,
  leave_type_id uuid not null references dreampulse.leave_types(id) on delete restrict,
  starts_on date not null,
  ends_on date not null,
  reason text not null default '',
  status dreampulse.approval_status not null default 'open',
  decided_by uuid references dreampulse.profiles(id),
  decided_at timestamptz,
  approval_id uuid references dreampulse.approvals(id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on)
);

create unique index if not exists dp_devices_membership_alias
  on dreampulse.devices (membership_id, device_alias);

alter table dreampulse.shift_templates enable row level security;
alter table dreampulse.shift_assignments enable row level security;
alter table dreampulse.leave_types enable row level security;
alter table dreampulse.leave_requests enable row level security;

drop policy if exists dp_shift_templates_org on dreampulse.shift_templates;
create policy dp_shift_templates_org on dreampulse.shift_templates
for all to authenticated
using (
  exists (
    select 1 from dreampulse.organization_memberships om
    where om.organization_id = shift_templates.organization_id
      and om.user_id = auth.uid()
      and om.is_active
  )
)
with check (
  exists (
    select 1 from dreampulse.organization_memberships om
    where om.organization_id = shift_templates.organization_id
      and om.user_id = auth.uid()
      and om.is_active
      and om.role in ('superadmin', 'owner', 'admin', 'manager')
  )
);

drop policy if exists dp_shift_assignments_org on dreampulse.shift_assignments;
create policy dp_shift_assignments_org on dreampulse.shift_assignments
for all to authenticated
using (
  exists (
    select 1 from dreampulse.organization_memberships om
    where om.organization_id = shift_assignments.organization_id
      and om.user_id = auth.uid()
      and om.is_active
  )
)
with check (
  exists (
    select 1 from dreampulse.organization_memberships om
    where om.organization_id = shift_assignments.organization_id
      and om.user_id = auth.uid()
      and om.is_active
      and om.role in ('superadmin', 'owner', 'admin', 'manager')
  )
);

drop policy if exists dp_leave_types_org on dreampulse.leave_types;
create policy dp_leave_types_org on dreampulse.leave_types
for select to authenticated
using (
  exists (
    select 1 from dreampulse.organization_memberships om
    where om.organization_id = leave_types.organization_id
      and om.user_id = auth.uid()
      and om.is_active
  )
);

drop policy if exists dp_leave_types_admin on dreampulse.leave_types;
create policy dp_leave_types_admin on dreampulse.leave_types
for all to authenticated
using (
  exists (
    select 1 from dreampulse.organization_memberships om
    where om.organization_id = leave_types.organization_id
      and om.user_id = auth.uid()
      and om.is_active
      and om.role in ('superadmin', 'owner', 'admin')
  )
)
with check (
  exists (
    select 1 from dreampulse.organization_memberships om
    where om.organization_id = leave_types.organization_id
      and om.user_id = auth.uid()
      and om.is_active
      and om.role in ('superadmin', 'owner', 'admin')
  )
);

drop policy if exists dp_leave_requests_self on dreampulse.leave_requests;
create policy dp_leave_requests_self on dreampulse.leave_requests
for all to authenticated
using (
  exists (
    select 1 from dreampulse.organization_memberships om
    where om.id = leave_requests.membership_id
      and om.user_id = auth.uid()
  )
  or exists (
    select 1 from dreampulse.organization_memberships om
    where om.organization_id = leave_requests.organization_id
      and om.user_id = auth.uid()
      and om.is_active
      and om.role in ('superadmin', 'owner', 'admin', 'manager')
  )
)
with check (
  exists (
    select 1 from dreampulse.organization_memberships om
    where om.id = leave_requests.membership_id
      and om.user_id = auth.uid()
  )
  or exists (
    select 1 from dreampulse.organization_memberships om
    where om.organization_id = leave_requests.organization_id
      and om.user_id = auth.uid()
      and om.is_active
      and om.role in ('superadmin', 'owner', 'admin', 'manager')
  )
);

grant select, insert, update, delete on dreampulse.shift_templates to authenticated, service_role;
grant select, insert, update, delete on dreampulse.shift_assignments to authenticated, service_role;
grant select, insert, update, delete on dreampulse.leave_types to authenticated, service_role;
grant select, insert, update, delete on dreampulse.leave_requests to authenticated, service_role;

-- Seed default leave types for existing orgs
insert into dreampulse.leave_types (organization_id, name, paid)
select o.id, t.name, t.paid
from dreampulse.organizations o
cross join (values
  ('Annual leave', true),
  ('Sick leave', true),
  ('Unpaid leave', false)
) as t(name, paid)
on conflict (organization_id, name) do nothing;

-- Ensure projects/policies readable by org members
drop policy if exists dp_projects_org on dreampulse.projects;
create policy dp_projects_org on dreampulse.projects
for select to authenticated
using (
  exists (
    select 1 from dreampulse.organization_memberships om
    where om.organization_id = projects.organization_id
      and om.user_id = auth.uid()
      and om.is_active
  )
);

drop policy if exists dp_projects_admin on dreampulse.projects;
create policy dp_projects_admin on dreampulse.projects
for all to authenticated
using (
  exists (
    select 1 from dreampulse.organization_memberships om
    where om.organization_id = projects.organization_id
      and om.user_id = auth.uid()
      and om.is_active
      and om.role in ('superadmin', 'owner', 'admin', 'manager')
  )
)
with check (
  exists (
    select 1 from dreampulse.organization_memberships om
    where om.organization_id = projects.organization_id
      and om.user_id = auth.uid()
      and om.is_active
      and om.role in ('superadmin', 'owner', 'admin', 'manager')
  )
);

drop policy if exists dp_project_assignments_org on dreampulse.project_assignments;
create policy dp_project_assignments_org on dreampulse.project_assignments
for select to authenticated
using (
  exists (
    select 1 from dreampulse.organization_memberships om
    where om.organization_id = project_assignments.organization_id
      and om.user_id = auth.uid()
      and om.is_active
  )
);

drop policy if exists dp_project_assignments_admin on dreampulse.project_assignments;
create policy dp_project_assignments_admin on dreampulse.project_assignments
for all to authenticated
using (
  exists (
    select 1 from dreampulse.organization_memberships om
    where om.organization_id = project_assignments.organization_id
      and om.user_id = auth.uid()
      and om.is_active
      and om.role in ('superadmin', 'owner', 'admin', 'manager')
  )
)
with check (
  exists (
    select 1 from dreampulse.organization_memberships om
    where om.organization_id = project_assignments.organization_id
      and om.user_id = auth.uid()
      and om.is_active
      and om.role in ('superadmin', 'owner', 'admin', 'manager')
  )
);

drop policy if exists dp_policy_versions_org on dreampulse.policy_versions;
create policy dp_policy_versions_org on dreampulse.policy_versions
for select to authenticated
using (
  exists (
    select 1 from dreampulse.organization_memberships om
    where om.organization_id = policy_versions.organization_id
      and om.user_id = auth.uid()
      and om.is_active
  )
);

drop policy if exists dp_policy_versions_admin on dreampulse.policy_versions;
create policy dp_policy_versions_admin on dreampulse.policy_versions
for all to authenticated
using (
  exists (
    select 1 from dreampulse.organization_memberships om
    where om.organization_id = policy_versions.organization_id
      and om.user_id = auth.uid()
      and om.is_active
      and om.role in ('superadmin', 'owner', 'admin')
  )
)
with check (
  exists (
    select 1 from dreampulse.organization_memberships om
    where om.organization_id = policy_versions.organization_id
      and om.user_id = auth.uid()
      and om.is_active
      and om.role in ('superadmin', 'owner', 'admin')
  )
);

drop policy if exists dp_policy_ack_self on dreampulse.policy_acknowledgments;
create policy dp_policy_ack_self on dreampulse.policy_acknowledgments
for all to authenticated
using (
  exists (
    select 1 from dreampulse.organization_memberships om
    where om.id = policy_acknowledgments.membership_id
      and om.user_id = auth.uid()
  )
  or exists (
    select 1 from dreampulse.organization_memberships om
    where om.organization_id = policy_acknowledgments.organization_id
      and om.user_id = auth.uid()
      and om.role in ('superadmin', 'owner', 'admin')
  )
)
with check (
  exists (
    select 1 from dreampulse.organization_memberships om
    where om.id = policy_acknowledgments.membership_id
      and om.user_id = auth.uid()
  )
);

grant select, insert, update, delete on dreampulse.projects to authenticated, service_role;
grant select, insert, update, delete on dreampulse.project_assignments to authenticated, service_role;
grant select, insert, update, delete on dreampulse.policy_versions to authenticated, service_role;
grant select, insert, update, delete on dreampulse.policy_acknowledgments to authenticated, service_role;
grant select, insert, update, delete on dreampulse.devices to authenticated, service_role;
