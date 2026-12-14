-- Demo activity: when people use the demo (clock in, take a break, enrol a device) as a demo user
-- inside a demo company, those rows have no seed_batch_id and used to block "delete demo data".
-- This tags them with the batch so the purge removes them too. Rows that belong to a real
-- (non-seed) person are never adopted, so the purge guard still refuses when real data is present.

create or replace function dreampulse.adopt_demo_activity(p_batch uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare
  t text;
  n int;
  v_total int := 0;
  v_companies uuid[];
  v_users uuid[];
begin
  select coalesce(array_agg(id), '{}') into v_companies from dreampulse.companies where seed_batch_id = p_batch;
  select coalesce(array_agg(id), '{}') into v_users from dreampulse.profiles where seed_batch_id = p_batch;

  -- Tables keyed by person: adopt rows of demo users in demo companies.
  foreach t in array array['device_heartbeats', 'activity_samples', 'app_usage', 'site_usage', 'privacy_requests', 'captures',
    'policy_acknowledgements', 'breaks', 'time_entries', 'time_corrections', 'attendance_days', 'leave_balances',
    'leave_requests', 'shift_swaps', 'live_status', 'shift_assignments', 'project_assignments', 'team_members', 'devices'] loop
    if exists (select 1 from information_schema.columns where table_schema = 'dreampulse' and table_name = t and column_name = 'user_id') then
      execute format('update dreampulse.%I set seed_batch_id = $1 where company_id = any($2) and user_id = any($3) and seed_batch_id is null', t)
        using p_batch, v_companies, v_users;
      get diagnostics n = row_count;
      v_total := v_total + n;
    end if;
  end loop;

  -- Company-level rows a demo admin created while demonstrating (projects, teams, rules…), only when
  -- the demo company has no real members at all.
  if not exists (
    select 1 from dreampulse.memberships m
    where m.company_id = any(v_companies) and not (m.user_id = any(v_users))
  ) then
    foreach t in array array['projects', 'teams', 'capture_policies', 'leave_types', 'holidays', 'app_rules', 'shifts', 'invites', 'departments'] loop
      execute format('update dreampulse.%I set seed_batch_id = $1 where company_id = any($2) and seed_batch_id is null', t)
        using p_batch, v_companies;
      get diagnostics n = row_count;
      v_total := v_total + n;
    end loop;
  end if;
  return v_total;
end $$;

revoke all on function dreampulse.adopt_demo_activity(uuid) from public, anon, authenticated;
grant execute on function dreampulse.adopt_demo_activity(uuid) to service_role;

notify pgrst, 'reload schema';
