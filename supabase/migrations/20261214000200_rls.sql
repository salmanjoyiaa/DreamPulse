-- Row level security for every DreamPulse table.
--
-- Model
--   employee     reads own rows plus shared company reference data (projects, teams, shifts, policy).
--   admin        reads and manages their company.
--   super_admin  reads platform tables and tenant metadata. Tenant captures only through
--                dreampulse.reveal_capture(), which requires a reason and writes the audit log.
-- Employees never write tables directly; their actions go through security definer
-- functions (next migration) that validate input and write the audit log.

-- ---------------------------------------------------------------------------
-- Helpers (security definer so they can read memberships without recursion)
-- ---------------------------------------------------------------------------
create or replace function dreampulse_private.is_super_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from dreampulse.platform_admins where user_id = auth.uid());
$$;

create or replace function dreampulse_private.is_member(p_company uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from dreampulse.memberships
    where company_id = p_company and user_id = auth.uid() and status = 'active'
  );
$$;

create or replace function dreampulse_private.is_admin(p_company uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from dreampulse.memberships m
    join dreampulse.companies c on c.id = m.company_id
    where m.company_id = p_company and m.user_id = auth.uid()
      and m.status = 'active' and m.role = 'admin' and c.status <> 'archived'
  );
$$;

create or replace function dreampulse_private.my_company_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select company_id from dreampulse.memberships where user_id = auth.uid() and status = 'active';
$$;

create or replace function dreampulse_private.shares_company(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from dreampulse.memberships a
    join dreampulse.memberships b on a.company_id = b.company_id
    where a.user_id = auth.uid() and a.status = 'active' and b.user_id = p_user
  );
$$;

create or replace function dreampulse_private.admin_of_user(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from dreampulse.memberships a
    join dreampulse.memberships b on a.company_id = b.company_id
    where a.user_id = auth.uid() and a.status = 'active' and a.role = 'admin' and b.user_id = p_user
  );
$$;

revoke all on all functions in schema dreampulse_private from public, anon;
grant usage on schema dreampulse_private to authenticated, service_role;
grant execute on all functions in schema dreampulse_private to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Grants: nothing for anon; authenticated may select everywhere (RLS filters)
-- and write only where an admin policy exists.
-- ---------------------------------------------------------------------------
grant usage on schema dreampulse to anon, authenticated, service_role;
revoke all on all tables in schema dreampulse from anon, authenticated;
grant select on all tables in schema dreampulse to authenticated;
grant all on all tables in schema dreampulse to service_role;
grant usage, select on all sequences in schema dreampulse to service_role;

grant insert, update, delete on
  dreampulse.departments, dreampulse.teams, dreampulse.team_members,
  dreampulse.shifts, dreampulse.shift_assignments,
  dreampulse.projects, dreampulse.project_assignments,
  dreampulse.leave_types, dreampulse.leave_balances, dreampulse.holidays,
  dreampulse.app_rules
to authenticated;
-- Column-scoped updates: admins cannot change plan, seats, ownership or tenant status.
grant update (role, title, department_id, status, track_apps, deactivated_at) on dreampulse.memberships to authenticated;
grant update (name, timezone, require_mfa) on dreampulse.companies to authenticated;
grant update (name, ownership) on dreampulse.devices to authenticated;
grant update (full_name, avatar_url, timezone) on dreampulse.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere
-- ---------------------------------------------------------------------------
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'dreampulse' loop
    execute format('alter table dreampulse.%I enable row level security', t.tablename);
    execute format('alter table dreampulse.%I force row level security', t.tablename);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Platform tables
-- ---------------------------------------------------------------------------
create policy plans_read on dreampulse.plans for select to authenticated using (true);
grant select on dreampulse.plans to anon;
create policy plans_read_anon on dreampulse.plans for select to anon using (true);

create policy platform_admins_read on dreampulse.platform_admins for select to authenticated
  using (user_id = auth.uid() or dreampulse_private.is_super_admin());

create policy seed_batches_read on dreampulse.seed_batches for select to authenticated
  using (dreampulse_private.is_super_admin());

create policy jobs_read on dreampulse.jobs for select to authenticated
  using (dreampulse_private.is_super_admin());

create policy retention_runs_read on dreampulse.retention_runs for select to authenticated
  using (dreampulse_private.is_super_admin());

create policy provisioning_read on dreampulse.provisioning_requests for select to authenticated
  using (dreampulse_private.is_super_admin());

create policy demo_requests_read on dreampulse.demo_requests for select to authenticated
  using (dreampulse_private.is_super_admin());

-- Super admins see tenant metadata (the companies row), never tenant data tables.
create policy companies_read on dreampulse.companies for select to authenticated
  using (dreampulse_private.is_member(id) or dreampulse_private.is_super_admin());
create policy companies_admin_update on dreampulse.companies for update to authenticated
  using (dreampulse_private.is_admin(id)) with check (dreampulse_private.is_admin(id));

-- ---------------------------------------------------------------------------
-- People
-- ---------------------------------------------------------------------------
create policy profiles_read on dreampulse.profiles for select to authenticated
  using (id = auth.uid() or dreampulse_private.admin_of_user(id));
create policy profiles_update_self on dreampulse.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy memberships_read on dreampulse.memberships for select to authenticated
  using (user_id = auth.uid() or dreampulse_private.is_admin(company_id));
create policy memberships_admin_update on dreampulse.memberships for update to authenticated
  using (dreampulse_private.is_admin(company_id)) with check (dreampulse_private.is_admin(company_id));

-- Company reference data: members read, admins write.
do $$
declare t text;
begin
  foreach t in array array['departments', 'teams', 'team_members', 'shifts', 'projects',
                           'project_assignments', 'leave_types', 'holidays', 'app_rules'] loop
    execute format(
      'create policy %1$s_read on dreampulse.%1$I for select to authenticated using (dreampulse_private.is_member(company_id))', t);
    execute format(
      'create policy %1$s_admin_insert on dreampulse.%1$I for insert to authenticated with check (dreampulse_private.is_admin(company_id))', t);
    execute format(
      'create policy %1$s_admin_update on dreampulse.%1$I for update to authenticated using (dreampulse_private.is_admin(company_id)) with check (dreampulse_private.is_admin(company_id))', t);
    execute format(
      'create policy %1$s_admin_delete on dreampulse.%1$I for delete to authenticated using (dreampulse_private.is_admin(company_id))', t);
  end loop;
end $$;

-- Policies: members read active and their own company's history; admins read all versions.
create policy capture_policies_read on dreampulse.capture_policies for select to authenticated
  using (
    dreampulse_private.is_admin(company_id)
    or (dreampulse_private.is_member(company_id) and status in ('active', 'retired'))
  );

-- ---------------------------------------------------------------------------
-- Per-user tenant data: the user sees their own rows, admins see their company.
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['shift_assignments', 'time_entries', 'breaks', 'attendance_days',
                           'time_corrections', 'leave_balances', 'leave_requests', 'devices',
                           'device_heartbeats', 'policy_acknowledgements', 'captures',
                           'activity_samples', 'app_usage', 'site_usage', 'privacy_requests'] loop
    execute format(
      'create policy %1$s_read on dreampulse.%1$I for select to authenticated using (
         (user_id = auth.uid() and dreampulse_private.is_member(company_id))
         or dreampulse_private.is_admin(company_id))', t);
  end loop;
end $$;

-- Swaps involve two people: both see them.
create policy shift_swaps_read on dreampulse.shift_swaps for select to authenticated
  using (
    ((user_id = auth.uid() or counterpart_user_id = auth.uid()) and dreampulse_private.is_member(company_id))
    or dreampulse_private.is_admin(company_id)
  );

-- Live status: the roster is visible to admins; employees see only themselves (no ranking of people).
create policy live_status_read on dreampulse.live_status for select to authenticated
  using ((user_id = auth.uid() and dreampulse_private.is_member(company_id)) or dreampulse_private.is_admin(company_id));

-- Admin writes on per-user tables that have no workflow function.
create policy shift_assignments_admin_insert on dreampulse.shift_assignments for insert to authenticated
  with check (dreampulse_private.is_admin(company_id));
create policy shift_assignments_admin_update on dreampulse.shift_assignments for update to authenticated
  using (dreampulse_private.is_admin(company_id)) with check (dreampulse_private.is_admin(company_id));
create policy shift_assignments_admin_delete on dreampulse.shift_assignments for delete to authenticated
  using (dreampulse_private.is_admin(company_id));
create policy leave_balances_admin_insert on dreampulse.leave_balances for insert to authenticated
  with check (dreampulse_private.is_admin(company_id));
create policy leave_balances_admin_update on dreampulse.leave_balances for update to authenticated
  using (dreampulse_private.is_admin(company_id)) with check (dreampulse_private.is_admin(company_id));
create policy leave_balances_admin_delete on dreampulse.leave_balances for delete to authenticated
  using (dreampulse_private.is_admin(company_id));
create policy devices_admin_update on dreampulse.devices for update to authenticated
  using (dreampulse_private.is_admin(company_id)) with check (dreampulse_private.is_admin(company_id));

-- Invites: admins only.
create policy invites_read on dreampulse.invites for select to authenticated
  using (dreampulse_private.is_admin(company_id));

-- ---------------------------------------------------------------------------
-- Audit log: append-only.
--   admins read their company's log; super admins read everything;
--   employees read entries about themselves (who viewed my captures).
-- No insert/update/delete grants: rows are written by dreampulse_private.audit().
-- ---------------------------------------------------------------------------
create policy audit_read on dreampulse.audit_log for select to authenticated
  using (
    dreampulse_private.is_super_admin()
    or (company_id is not null and dreampulse_private.is_admin(company_id))
    or (subject_user_id = auth.uid())
  );

revoke insert, update, delete, truncate on dreampulse.audit_log from authenticated, anon, service_role;
grant insert on dreampulse.audit_log to service_role;

create or replace function dreampulse_private.audit_log_immutable()
returns trigger language plpgsql as $$
begin
  -- The only exception: removing rows that belong to a demo seed batch, from the seed purge function.
  if tg_op = 'DELETE'
     and old.seed_batch_id is not null
     and current_setting('dreampulse.seed_purge', true) = old.seed_batch_id::text then
    return old;
  end if;
  raise exception 'audit_log is append-only (% blocked)', tg_op using errcode = '42501';
end $$;

create trigger audit_log_no_update before update on dreampulse.audit_log
  for each row execute function dreampulse_private.audit_log_immutable();
create trigger audit_log_no_delete before delete on dreampulse.audit_log
  for each row execute function dreampulse_private.audit_log_immutable();

create or replace function dreampulse_private.audit_log_no_truncate()
returns trigger language plpgsql as $$
begin
  raise exception 'audit_log is append-only (TRUNCATE blocked)' using errcode = '42501';
end $$;
create trigger audit_log_no_truncate before truncate on dreampulse.audit_log
  for each statement execute function dreampulse_private.audit_log_no_truncate();

create or replace function dreampulse_private.audit(
  p_company uuid,
  p_action text,
  p_target_type text default null,
  p_target_id text default null,
  p_subject uuid default null,
  p_reason text default null,
  p_metadata jsonb default '{}'::jsonb
) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_id bigint;
  v_label text;
begin
  select coalesce(p.full_name, 'System') into v_label
  from (select auth.uid() as uid) u
  left join dreampulse.profiles p on p.id = u.uid;

  insert into dreampulse.audit_log (company_id, actor_user_id, actor_label, action, target_type, target_id,
                                    subject_user_id, reason, metadata)
  values (p_company, auth.uid(), coalesce(v_label, 'System'), p_action, p_target_type, p_target_id,
          p_subject, p_reason, coalesce(p_metadata, '{}'::jsonb))
  returning id into v_id;
  return v_id;
end $$;
revoke all on function dreampulse_private.audit(uuid, text, text, text, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function dreampulse_private.audit(uuid, text, text, text, uuid, text, jsonb) to service_role;
