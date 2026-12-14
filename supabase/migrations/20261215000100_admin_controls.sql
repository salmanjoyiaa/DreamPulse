-- Admin controls: per-company feature switches, platform settings (contact email, download
-- links), permanent removal of an employee or a project, and super-admin management.

-- ---------------------------------------------------------------------------
-- Features: the plan's list, with per-company overrides set by a super admin.
-- ---------------------------------------------------------------------------
alter table dreampulse.companies
  add column if not exists feature_overrides jsonb not null default '{}'::jsonb;

create or replace function dreampulse.company_features(p_company uuid)
returns text[] language plpgsql stable security definer set search_path = '' as $$
declare
  v_plan text[];
  v_over jsonb;
  v_out text[];
begin
  if not (dreampulse_private.is_member(p_company) or dreampulse_private.is_super_admin()) then
    perform dreampulse_private.fail('forbidden', 'You do not have access to this company.');
  end if;
  select p.features, c.feature_overrides into v_plan, v_over
  from dreampulse.companies c join dreampulse.plans p on p.id = c.plan_id
  where c.id = p_company;
  select coalesce(array_agg(f order by f), '{}') into v_out from (
    select f from unnest(coalesce(v_plan, '{}')) f where coalesce((v_over ->> f)::boolean, true)
    union
    select key from jsonb_each_text(coalesce(v_over, '{}')) where value::boolean
  ) x;
  return v_out;
end $$;

create or replace function dreampulse.set_company_features(p_company uuid, p_overrides jsonb, p_reason text default null)
returns text[] language plpgsql security definer set search_path = '' as $$
declare
  v_allowed text[] := array['attendance', 'breaks', 'leave', 'basic_reports', 'shifts', 'projects', 'screenshots',
                            'activity', 'approvals', 'advanced_reports', 'sso', 'audit_export', 'api'];
  v_key text;
  v_clean jsonb := '{}'::jsonb;
  v_before jsonb;
begin
  perform dreampulse_private.require_super_admin();
  for v_key in select jsonb_object_keys(coalesce(p_overrides, '{}')) loop
    if not v_key = any (v_allowed) then
      perform dreampulse_private.fail('invalid_feature', format('Unknown feature %s.', v_key));
    end if;
    if jsonb_typeof(p_overrides -> v_key) = 'boolean' then
      v_clean := v_clean || jsonb_build_object(v_key, p_overrides -> v_key);
    end if;
  end loop;
  -- Core time tracking cannot be switched off.
  v_clean := v_clean - 'attendance' - 'breaks';
  select feature_overrides into v_before from dreampulse.companies where id = p_company for update;
  if not found then
    perform dreampulse_private.fail('not_found', 'Company not found.');
  end if;
  update dreampulse.companies set feature_overrides = v_clean where id = p_company;
  perform dreampulse_private.audit(p_company, 'company.features', 'company', p_company::text, null, nullif(trim(coalesce(p_reason, '')), ''),
                                   jsonb_build_object('before', v_before, 'after', v_clean));
  return dreampulse.company_features(p_company);
end $$;

-- ---------------------------------------------------------------------------
-- Platform settings. Only listed keys exist; some are public (marketing pages).
-- ---------------------------------------------------------------------------
create table if not exists dreampulse.platform_settings (
  key text primary key check (key in ('contact_email', 'sales_note', 'desktop_windows_url', 'desktop_macos_url', 'desktop_linux_url')),
  value text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table dreampulse.platform_settings enable row level security;
alter table dreampulse.platform_settings force row level security;
drop policy if exists platform_settings_super_read on dreampulse.platform_settings;
create policy platform_settings_super_read on dreampulse.platform_settings for select to authenticated
  using (dreampulse_private.is_super_admin());
grant select on dreampulse.platform_settings to authenticated;

-- Public: the contact email for pricing and the sales note.
create or replace function dreampulse.public_settings()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
  from dreampulse.platform_settings where key in ('contact_email', 'sales_note') and value <> '';
$$;
grant execute on function dreampulse.public_settings() to anon, authenticated;

-- Signed-in members only: desktop download links (installers are not public).
create or replace function dreampulse.download_links()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    perform dreampulse_private.fail('forbidden', 'Sign in to download the desktop app.');
  end if;
  return (select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
          from dreampulse.platform_settings where key like 'desktop_%' and value <> '');
end $$;
revoke all on function dreampulse.download_links() from public, anon;
grant execute on function dreampulse.download_links() to authenticated;

create or replace function dreampulse.set_platform_settings(p_values jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r record;
  v text;
begin
  perform dreampulse_private.require_super_admin();
  for r in select key, value from jsonb_each_text(coalesce(p_values, '{}')) loop
    v := trim(coalesce(r.value, ''));
    if r.key = 'contact_email' and v <> '' and v !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
      perform dreampulse_private.fail('invalid_email', 'Enter a valid email address.');
    end if;
    if r.key like 'desktop_%' and v <> '' and v !~ '^https://' then
      perform dreampulse_private.fail('invalid_url', 'Download links must start with https://');
    end if;
    insert into dreampulse.platform_settings (key, value, updated_at, updated_by)
    values (r.key, left(v, 500), now(), auth.uid())
    on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = auth.uid();
  end loop;
  perform dreampulse_private.audit(null, 'platform.settings', 'platform', null, null, null, coalesce(p_values, '{}'));
  return (select jsonb_object_agg(key, value) from dreampulse.platform_settings);
end $$;
revoke all on function dreampulse.set_platform_settings(jsonb) from public, anon;
grant execute on function dreampulse.set_platform_settings(jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Permanently remove one person from one company: their time, leave, devices, activity and
-- captures there. The audit log keeps its rows (it never references people by foreign key).
-- Returns capture file paths for the server to delete, and whether the account is still used.
-- ---------------------------------------------------------------------------
create or replace function dreampulse.delete_member(p_company uuid, p_user uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_m dreampulse.memberships;
  v_paths text[];
  v_name text;
  t record;
begin
  perform dreampulse_private.require_admin(p_company);
  if length(trim(coalesce(p_reason, ''))) < 8 then
    perform dreampulse_private.fail('reason_required', 'Give a reason of at least 8 characters.');
  end if;
  if p_user = auth.uid() then
    perform dreampulse_private.fail('self', 'You cannot remove yourself.');
  end if;
  select * into v_m from dreampulse.memberships where company_id = p_company and user_id = p_user;
  if v_m.user_id is null then
    perform dreampulse_private.fail('not_found', 'This person is not in the company.');
  end if;
  if v_m.is_owner then
    perform dreampulse_private.fail('owner', 'The owner cannot be removed. Transfer ownership first.');
  end if;
  if v_m.status = 'active' then
    perform dreampulse_private.fail('still_active', 'Deactivate this person before deleting them permanently.');
  end if;
  select full_name into v_name from dreampulse.profiles where id = p_user;

  select coalesce(array_agg(storage_path), '{}') into v_paths
  from dreampulse.captures where company_id = p_company and user_id = p_user and storage_path is not null;

  update dreampulse.teams set lead_user_id = null where company_id = p_company and lead_user_id = p_user;
  update dreampulse.projects set owner_user_id = null where company_id = p_company and owner_user_id = p_user;
  delete from dreampulse.shift_swaps where company_id = p_company and (user_id = p_user or counterpart_user_id = p_user);

  -- Every company table keyed by person; attendance_days last (deletes recompute it).
  for t in
    select c1.table_name from information_schema.columns c1
    join information_schema.columns c2 on c2.table_schema = c1.table_schema and c2.table_name = c1.table_name and c2.column_name = 'user_id'
    join information_schema.tables tb on tb.table_schema = c1.table_schema and tb.table_name = c1.table_name and tb.table_type = 'BASE TABLE'
    where c1.table_schema = 'dreampulse' and c1.column_name = 'company_id'
      and c1.table_name not in ('memberships', 'audit_log', 'attendance_days')
  loop
    execute format('delete from dreampulse.%I where company_id = $1 and user_id = $2', t.table_name) using p_company, p_user;
  end loop;
  delete from dreampulse.attendance_days where company_id = p_company and user_id = p_user;
  delete from dreampulse.memberships where company_id = p_company and user_id = p_user;

  perform dreampulse_private.audit(p_company, 'member.delete', 'user', p_user::text, p_user, trim(p_reason),
                                   jsonb_build_object('name', v_name, 'captures', coalesce(array_length(v_paths, 1), 0)));
  return jsonb_build_object(
    'storage_paths', to_jsonb(v_paths),
    'other_memberships', (select count(*) from dreampulse.memberships where user_id = p_user),
    'platform_admin', exists (select 1 from dreampulse.platform_admins where user_id = p_user)
  );
end $$;
revoke all on function dreampulse.delete_member(uuid, uuid, text) from public, anon;
grant execute on function dreampulse.delete_member(uuid, uuid, text) to authenticated;

-- A project with logged time is archived instead, so reports keep their history.
create or replace function dreampulse.delete_project(p_project uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v dreampulse.projects;
begin
  select * into v from dreampulse.projects where id = p_project;
  if v.id is null then
    perform dreampulse_private.fail('not_found', 'Project not found.');
  end if;
  perform dreampulse_private.require_admin(v.company_id);
  if exists (select 1 from dreampulse.time_entries where project_id = p_project)
     or exists (select 1 from dreampulse.app_usage where project_id = p_project) then
    perform dreampulse_private.fail('project_has_time', 'This project has logged time. Archive it instead so reports keep its history.');
  end if;
  delete from dreampulse.projects where id = p_project;
  perform dreampulse_private.audit(v.company_id, 'project.delete', 'project', p_project::text, null, null,
                                   jsonb_build_object('name', v.name, 'code', v.code));
end $$;
revoke all on function dreampulse.delete_project(uuid) from public, anon;
grant execute on function dreampulse.delete_project(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Super admins: grant and revoke (never the last one, never yourself).
-- ---------------------------------------------------------------------------
create or replace function dreampulse.set_platform_admin(p_user uuid, p_grant boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform dreampulse_private.require_super_admin();
  if p_grant then
    insert into dreampulse.platform_admins (user_id) values (p_user) on conflict do nothing;
  else
    if p_user = auth.uid() then
      perform dreampulse_private.fail('self', 'You cannot remove your own super admin access.');
    end if;
    if (select count(*) from dreampulse.platform_admins) <= 1 then
      perform dreampulse_private.fail('last_admin', 'There must be at least one super admin.');
    end if;
    delete from dreampulse.platform_admins where user_id = p_user;
  end if;
  perform dreampulse.refresh_role_claims(array[p_user]);
  perform dreampulse_private.audit(null, case when p_grant then 'platform.admin_grant' else 'platform.admin_revoke' end,
                                   'user', p_user::text, p_user, null, '{}'::jsonb);
end $$;
revoke all on function dreampulse.set_platform_admin(uuid, boolean) from public, anon;
grant execute on function dreampulse.set_platform_admin(uuid, boolean) to authenticated, service_role;

revoke all on function dreampulse.set_company_features(uuid, jsonb, text) from public, anon;
grant execute on function dreampulse.set_company_features(uuid, jsonb, text) to authenticated;
grant execute on function dreampulse.company_features(uuid) to authenticated;

notify pgrst, 'reload schema';
