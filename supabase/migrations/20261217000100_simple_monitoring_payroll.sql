-- Simpler monitoring and payroll.
--
-- Monitoring: the company admin switches screenshots and activity tracking on or off and the change
-- applies at once (no review step, no per-version acknowledgements, no blur, no reason to view).
-- Employees agree once, during onboarding, that their work activity is shared with their company,
-- and they keep seeing every capture of their own screen in their dashboard. A super admin still
-- decides per company whether screenshots (and payroll) are available at all.
--
-- Payroll: pay settings, pay rates, and pay runs (draft, approved, paid) calculated from tracked
-- time and approved leave. DreamPulse records payroll; it does not move money.

-- ===========================================================================
-- Feature checks
-- ===========================================================================
create or replace function dreampulse_private.has_feature(p_company uuid, p_feature text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from dreampulse.companies c join dreampulse.plans p on p.id = c.plan_id
    where c.id = p_company
      and coalesce((c.feature_overrides ->> p_feature)::boolean, p_feature = any (p.features))
  );
$$;
revoke all on function dreampulse_private.has_feature(uuid, text) from public, anon;
grant execute on function dreampulse_private.has_feature(uuid, text) to authenticated, service_role;

create or replace function dreampulse_private.require_feature(p_company uuid, p_feature text)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not dreampulse_private.has_feature(p_company, p_feature) then
    perform dreampulse_private.fail('feature_off', 'This feature is not switched on for your company. Contact DreamPulse to turn it on.');
  end if;
end $$;
revoke all on function dreampulse_private.require_feature(uuid, text) from public, anon;
grant execute on function dreampulse_private.require_feature(uuid, text) to authenticated, service_role;

-- Payroll joins the features a super admin can switch per company. Enterprise includes it.
create or replace function dreampulse.set_company_features(p_company uuid, p_overrides jsonb, p_reason text default null)
returns text[] language plpgsql security definer set search_path = '' as $$
declare
  v_allowed text[] := array['attendance', 'breaks', 'leave', 'basic_reports', 'shifts', 'projects', 'screenshots',
                            'activity', 'approvals', 'advanced_reports', 'payroll', 'sso', 'audit_export', 'api'];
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

update dreampulse.plans set summary = '+ payroll, audit export, SSO' where id = 'enterprise';
update dreampulse.plans set features = array_append(features, 'payroll')
where id = 'enterprise' and not 'payroll' = any (features);

-- ===========================================================================
-- Monitoring consent, given once per company during onboarding
-- ===========================================================================
alter table dreampulse.memberships add column if not exists monitoring_consent_at timestamptz;

create or replace function dreampulse.give_monitoring_consent(p_company uuid)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare v timestamptz;
begin
  perform dreampulse_private.require_member(p_company);
  update dreampulse.memberships set monitoring_consent_at = coalesce(monitoring_consent_at, now())
  where company_id = p_company and user_id = auth.uid()
  returning monitoring_consent_at into v;
  perform dreampulse_private.audit(p_company, 'monitoring.consent', 'user', auth.uid()::text, auth.uid(), null, '{}'::jsonb);
  return v;
end $$;
revoke all on function dreampulse.give_monitoring_consent(uuid) from public, anon;
grant execute on function dreampulse.give_monitoring_consent(uuid) to authenticated;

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
        'department', d.name, 'monitoring_consent_at', m.monitoring_consent_at) order by m.joined_at)
      from dreampulse.memberships m
      join dreampulse.companies c on c.id = m.company_id
      left join dreampulse.departments d on d.id = m.department_id
      where m.user_id = auth.uid() and m.status = 'active' and c.status in ('active', 'onboarding')
    ), '[]'::jsonb)
  );
$$;

-- Tracking starts only after the employee has agreed. Corrections and system repairs are unaffected.
create or replace function dreampulse_private.time_entries_source_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    return new; -- migrations, seeds and scheduled jobs
  end if;
  if new.source = 'web' then
    perform dreampulse_private.fail('desktop_only', 'Clock in from the DreamPulse desktop app.');
  end if;
  if new.source = 'desktop' and not dreampulse_private.is_tracked(new.company_id, new.user_id) then
    perform dreampulse_private.fail('not_tracked', 'Admins do not clock in. Open your dashboard on the web to manage your company.');
  end if;
  if new.source = 'desktop' and not exists (
    select 1 from dreampulse.memberships
    where company_id = new.company_id and user_id = new.user_id and monitoring_consent_at is not null
  ) then
    perform dreampulse_private.fail('consent_required', 'Finish setting up your account: sign in to DreamPulse on the web once and accept the tracking notice.');
  end if;
  return new;
end $$;

-- ===========================================================================
-- Capture policy: applied directly by the company admin
-- ===========================================================================
alter table dreampulse.capture_policies alter column blur_by_default set default false;
alter table dreampulse.capture_policies alter column require_acknowledgement set default false;
alter table dreampulse.capture_policies alter column notify_on_admin_view set default false;
update dreampulse.capture_policies
set blur_by_default = false, require_acknowledgement = false, notify_on_admin_view = false
where blur_by_default or require_acknowledgement or notify_on_admin_view;

-- A version that was waiting for review is what the admin asked for: apply it now.
do $$
declare r record;
begin
  for r in select * from dreampulse.capture_policies where status = 'pending_approval' loop
    update dreampulse.capture_policies set status = 'retired' where company_id = r.company_id and status = 'active';
    update dreampulse.capture_policies set status = 'active', activated_at = now(), approved_at = now(),
      review_note = 'Applied by the company admin'
    where id = r.id;
  end loop;
end $$;

create or replace function dreampulse.apply_policy(p_company uuid, p_settings jsonb)
returns dreampulse.capture_policies language plpgsql security definer set search_path = '' as $$
declare
  v_active dreampulse.capture_policies;
  v dreampulse.capture_policies;
  v_next int;
  s jsonb := coalesce(p_settings, '{}'::jsonb);
  v_shots boolean;
  v_interval int;
  v_retention int;
  v_idle int;
  v_break int;
begin
  perform dreampulse_private.require_admin(p_company);
  -- One change at a time per company.
  perform 1 from dreampulse.companies where id = p_company for update;
  v_active := dreampulse_private.active_policy(p_company);

  v_shots := coalesce((s->>'screenshots_enabled')::boolean, v_active.screenshots_enabled, false);
  v_interval := coalesce((s->>'capture_interval_minutes')::int, v_active.capture_interval_minutes, 5);
  v_retention := coalesce((s->>'retention_days')::int, v_active.retention_days, 7);
  v_idle := coalesce((s->>'idle_warning_seconds')::int, v_active.idle_warning_seconds, 240);
  v_break := coalesce((s->>'auto_break_seconds')::int, v_active.auto_break_seconds, 300);

  if v_shots and not dreampulse_private.has_feature(p_company, 'screenshots') then
    perform dreampulse_private.fail('feature_off', 'Screenshots are not included for your company. Contact DreamPulse to turn them on.');
  end if;
  if v_interval not in (5, 10, 15) then
    perform dreampulse_private.fail('invalid_interval', 'Choose one capture every 5, 10 or 15 minutes.');
  end if;
  if v_retention not between 1 and 30 then
    perform dreampulse_private.fail('invalid_retention', 'Keep captures for 1 to 30 days.');
  end if;
  if v_idle not between 60 and 3600 or v_break not between 120 and 7200 or v_break <= v_idle then
    perform dreampulse_private.fail('invalid_idle', 'The automatic break must start after the idle warning.');
  end if;

  -- A leftover draft from the old review flow becomes this version.
  select * into v from dreampulse.capture_policies where company_id = p_company and status in ('draft', 'pending_approval');
  if v.id is null then
    select coalesce(max(version), 0) + 1 into v_next from dreampulse.capture_policies where company_id = p_company;
    insert into dreampulse.capture_policies (company_id, version, status, created_by)
    values (p_company, v_next, 'draft', auth.uid()) returning * into v;
  end if;

  update dreampulse.capture_policies set status = 'retired' where company_id = p_company and status = 'active';
  update dreampulse.capture_policies set
    status = 'active',
    idle_warning_seconds = v_idle,
    auto_break_seconds = v_break,
    auto_resume = coalesce((s->>'auto_resume')::boolean, v_active.auto_resume, true),
    backdate_idle = coalesce((s->>'backdate_idle')::boolean, v_active.backdate_idle, false),
    pause_on_lock = coalesce((s->>'pause_on_lock')::boolean, v_active.pause_on_lock, true),
    screenshots_enabled = v_shots,
    capture_interval_minutes = v_interval,
    retention_days = v_retention,
    blur_by_default = false,
    skip_private_windows = true,
    track_apps = coalesce((s->>'track_apps')::boolean, v_active.track_apps, true),
    track_websites = coalesce((s->>'track_websites')::boolean, v_active.track_websites, true),
    work_window_only = coalesce((s->>'work_window_only')::boolean, v_active.work_window_only, true),
    require_acknowledgement = false,
    notify_on_admin_view = false,
    created_by = auth.uid(),
    submitted_at = now(),
    approved_by = auth.uid(),
    approved_at = now(),
    activated_at = now(),
    review_note = null
  where id = v.id returning * into v;

  perform dreampulse_private.audit(p_company, 'policy.apply', 'capture_policy', v.id::text, null, null,
    jsonb_build_object('version', v.version, 'screenshots', v.screenshots_enabled, 'interval', v.capture_interval_minutes));
  return v;
end $$;
revoke all on function dreampulse.apply_policy(uuid, jsonb) from public, anon;
grant execute on function dreampulse.apply_policy(uuid, jsonb) to authenticated;

-- The review flow is retired.
create or replace function dreampulse.submit_policy(p_policy uuid)
returns dreampulse.capture_policies language plpgsql security definer set search_path = '' as $$
begin
  perform dreampulse_private.fail('retired', 'Policy changes now apply as soon as you save them.');
end $$;

-- ===========================================================================
-- Captures: need the feature and the employee's consent; viewing needs no reason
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
  if v_policy.id is null or not v_policy.screenshots_enabled or not dreampulse_private.has_feature(p_company, 'screenshots') then
    perform dreampulse_private.fail('capture_off', 'Screenshots are off for your company.');
  end if;
  if not exists (select 1 from dreampulse.memberships where company_id = p_company and user_id = auth.uid() and monitoring_consent_at is not null) then
    perform dreampulse_private.fail('consent_required', 'Accept the tracking notice on the web first.');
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

create or replace function dreampulse.reveal_capture(p_capture uuid, p_reason text default null)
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
  if v.storage_path is null then
    perform dreampulse_private.fail('skipped', 'This capture was skipped; there is nothing to view.');
  end if;
  return jsonb_build_object('storage_path', v.storage_path, 'own', false);
end $$;
revoke all on function dreampulse.reveal_capture(uuid, text) from public, anon;
grant execute on function dreampulse.reveal_capture(uuid, text) to authenticated;

-- ===========================================================================
-- Payroll
-- ===========================================================================
create table if not exists dreampulse.payroll_settings (
  company_id uuid primary key references dreampulse.companies(id) on delete cascade,
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  pay_frequency text not null default 'monthly' check (pay_frequency in ('weekly', 'biweekly', 'semimonthly', 'monthly')),
  overtime_weekly_hours numeric(5, 2) not null default 40 check (overtime_weekly_hours between 0 and 168),
  overtime_multiplier numeric(4, 2) not null default 1.5 check (overtime_multiplier between 1 and 3),
  leave_hours_per_day numeric(4, 2) not null default 8 check (leave_hours_per_day between 1 and 24),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

create table if not exists dreampulse.pay_rates (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  user_id uuid not null references dreampulse.profiles(id) on delete cascade,
  pay_type text not null check (pay_type in ('hourly', 'monthly')),
  amount numeric(12, 2) not null check (amount >= 0 and amount <= 10000000),
  effective_from date not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (company_id, user_id, effective_from)
);
create index if not exists pay_rates_lookup_idx on dreampulse.pay_rates (company_id, user_id, effective_from desc);

create table if not exists dreampulse.payroll_runs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  period_start date not null,
  period_end date not null,
  status text not null default 'draft' check (status in ('draft', 'approved', 'paid')),
  currency text not null,
  employees integer not null default 0,
  total_hours numeric(10, 2) not null default 0,
  total_gross numeric(14, 2) not null default 0,
  total_net numeric(14, 2) not null default 0,
  note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  paid_by uuid references auth.users(id) on delete set null,
  paid_at timestamptz,
  check (period_end >= period_start and period_end - period_start <= 62)
);
create index if not exists payroll_runs_company_idx on dreampulse.payroll_runs (company_id, period_start desc);

create table if not exists dreampulse.payroll_lines (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references dreampulse.payroll_runs(id) on delete cascade,
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  user_id uuid not null references dreampulse.profiles(id) on delete cascade,
  pay_type text not null check (pay_type in ('hourly', 'monthly')),
  rate numeric(12, 2) not null,
  regular_minutes integer not null default 0,
  overtime_minutes integer not null default 0,
  paid_leave_days numeric(6, 1) not null default 0,
  unpaid_leave_days numeric(6, 1) not null default 0,
  base_pay numeric(14, 2) not null default 0,
  overtime_pay numeric(14, 2) not null default 0,
  leave_pay numeric(14, 2) not null default 0,
  leave_deduction numeric(14, 2) not null default 0,
  bonus numeric(14, 2) not null default 0 check (bonus >= 0),
  deductions numeric(14, 2) not null default 0 check (deductions >= 0),
  gross numeric(14, 2) not null default 0,
  net numeric(14, 2) not null default 0,
  note text,
  unique (run_id, user_id)
);
create index if not exists payroll_lines_user_idx on dreampulse.payroll_lines (company_id, user_id);

alter table dreampulse.payroll_settings enable row level security;
alter table dreampulse.payroll_settings force row level security;
alter table dreampulse.pay_rates enable row level security;
alter table dreampulse.pay_rates force row level security;
alter table dreampulse.payroll_runs enable row level security;
alter table dreampulse.payroll_runs force row level security;
alter table dreampulse.payroll_lines enable row level security;
alter table dreampulse.payroll_lines force row level security;

drop policy if exists payroll_settings_read on dreampulse.payroll_settings;
create policy payroll_settings_read on dreampulse.payroll_settings for select to authenticated
  using (dreampulse_private.is_member(company_id));
drop policy if exists pay_rates_read on dreampulse.pay_rates;
create policy pay_rates_read on dreampulse.pay_rates for select to authenticated
  using (dreampulse_private.is_admin(company_id) or (user_id = (select auth.uid()) and dreampulse_private.is_member(company_id)));
-- Employees see their own payslips once a run is approved. The helpers read the other table
-- without row security, so the two rules do not depend on each other.
create or replace function dreampulse_private.run_released(p_run uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from dreampulse.payroll_runs where id = p_run and status in ('approved', 'paid'));
$$;
create or replace function dreampulse_private.has_payslip(p_run uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from dreampulse.payroll_lines where run_id = p_run and user_id = auth.uid());
$$;
revoke all on function dreampulse_private.run_released(uuid) from public, anon;
revoke all on function dreampulse_private.has_payslip(uuid) from public, anon;
grant execute on function dreampulse_private.run_released(uuid) to authenticated;
grant execute on function dreampulse_private.has_payslip(uuid) to authenticated;

drop policy if exists payroll_runs_read on dreampulse.payroll_runs;
create policy payroll_runs_read on dreampulse.payroll_runs for select to authenticated
  using (dreampulse_private.is_admin(company_id) or (
    status in ('approved', 'paid') and dreampulse_private.is_member(company_id) and dreampulse_private.has_payslip(id)));
drop policy if exists payroll_lines_read on dreampulse.payroll_lines;
create policy payroll_lines_read on dreampulse.payroll_lines for select to authenticated
  using (dreampulse_private.is_admin(company_id) or (
    user_id = (select auth.uid()) and dreampulse_private.is_member(company_id) and dreampulse_private.run_released(run_id)));

grant select on dreampulse.payroll_settings, dreampulse.pay_rates, dreampulse.payroll_runs, dreampulse.payroll_lines to authenticated;
grant all on dreampulse.payroll_settings, dreampulse.pay_rates, dreampulse.payroll_runs, dreampulse.payroll_lines to service_role;

create or replace function dreampulse_private.payroll_settings_of(p_company uuid)
returns dreampulse.payroll_settings language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select s from dreampulse.payroll_settings s where s.company_id = p_company),
    row(p_company, 'USD', 'monthly', 40, 1.5, 8, now(), null)::dreampulse.payroll_settings);
$$;
revoke all on function dreampulse_private.payroll_settings_of(uuid) from public, anon;
grant execute on function dreampulse_private.payroll_settings_of(uuid) to authenticated, service_role;

create or replace function dreampulse.set_payroll_settings(p_company uuid, p_settings jsonb)
returns dreampulse.payroll_settings language plpgsql security definer set search_path = '' as $$
declare
  v dreampulse.payroll_settings;
  s jsonb := coalesce(p_settings, '{}'::jsonb);
  cur dreampulse.payroll_settings;
begin
  perform dreampulse_private.require_admin(p_company);
  perform dreampulse_private.require_feature(p_company, 'payroll');
  cur := dreampulse_private.payroll_settings_of(p_company);
  insert into dreampulse.payroll_settings (company_id, currency, pay_frequency, overtime_weekly_hours, overtime_multiplier,
                                           leave_hours_per_day, updated_at, updated_by)
  values (p_company,
          upper(coalesce(s->>'currency', cur.currency)),
          coalesce(s->>'pay_frequency', cur.pay_frequency),
          coalesce((s->>'overtime_weekly_hours')::numeric, cur.overtime_weekly_hours),
          coalesce((s->>'overtime_multiplier')::numeric, cur.overtime_multiplier),
          coalesce((s->>'leave_hours_per_day')::numeric, cur.leave_hours_per_day),
          now(), auth.uid())
  on conflict (company_id) do update set
    currency = excluded.currency, pay_frequency = excluded.pay_frequency,
    overtime_weekly_hours = excluded.overtime_weekly_hours, overtime_multiplier = excluded.overtime_multiplier,
    leave_hours_per_day = excluded.leave_hours_per_day, updated_at = now(), updated_by = auth.uid()
  returning * into v;
  perform dreampulse_private.audit(p_company, 'payroll.settings', 'company', p_company::text, null, null, to_jsonb(v) - 'updated_by');
  return v;
end $$;
revoke all on function dreampulse.set_payroll_settings(uuid, jsonb) from public, anon;
grant execute on function dreampulse.set_payroll_settings(uuid, jsonb) to authenticated;

create or replace function dreampulse.set_pay_rate(p_company uuid, p_user uuid, p_pay_type text, p_amount numeric, p_effective_from date default null)
returns dreampulse.pay_rates language plpgsql security definer set search_path = '' as $$
declare
  v dreampulse.pay_rates;
  v_from date := coalesce(p_effective_from, dreampulse_private.local_date(p_company, now()));
begin
  perform dreampulse_private.require_admin(p_company);
  perform dreampulse_private.require_feature(p_company, 'payroll');
  if not exists (select 1 from dreampulse.memberships where company_id = p_company and user_id = p_user and role = 'employee') then
    perform dreampulse_private.fail('not_found', 'Pay rates are set for employees of this company.');
  end if;
  if p_pay_type not in ('hourly', 'monthly') then
    perform dreampulse_private.fail('invalid_pay_type', 'Choose hourly or monthly pay.');
  end if;
  if p_amount is null or p_amount < 0 or p_amount > 10000000 then
    perform dreampulse_private.fail('invalid_amount', 'Enter a pay amount of 0 or more.');
  end if;
  insert into dreampulse.pay_rates (company_id, user_id, pay_type, amount, effective_from, created_by)
  values (p_company, p_user, p_pay_type, round(p_amount, 2), v_from, auth.uid())
  on conflict (company_id, user_id, effective_from) do update set pay_type = excluded.pay_type, amount = excluded.amount,
    created_by = excluded.created_by, created_at = now()
  returning * into v;
  perform dreampulse_private.audit(p_company, 'payroll.rate', 'user', p_user::text, p_user, null,
    jsonb_build_object('pay_type', v.pay_type, 'amount', v.amount, 'effective_from', v.effective_from));
  return v;
end $$;
revoke all on function dreampulse.set_pay_rate(uuid, uuid, text, numeric, date) from public, anon;
grant execute on function dreampulse.set_pay_rate(uuid, uuid, text, numeric, date) to authenticated;

-- Fixed monthly pay for a period: a calendar month pays the monthly amount, half a month (1-15 or
-- 16-end) half of it, anything else is prorated by calendar days.
create or replace function dreampulse_private.monthly_pay_for(p_amount numeric, p_start date, p_end date)
returns numeric language sql immutable set search_path = '' as $$
  select round(case
    when p_start = date_trunc('month', p_start)::date
         and p_end = (date_trunc('month', p_start) + interval '1 month - 1 day')::date then p_amount
    when date_trunc('month', p_start) = date_trunc('month', p_end)
         and ((extract(day from p_start) = 1 and extract(day from p_end) = 15)
           or (extract(day from p_start) = 16 and p_end = (date_trunc('month', p_start) + interval '1 month - 1 day')::date))
      then p_amount / 2
    else p_amount * 12 * (p_end - p_start + 1) / 365.0
  end, 2);
$$;

-- Weekdays (Monday to Friday) between two dates, inclusive.
create or replace function dreampulse_private.weekdays_between(p_start date, p_end date)
returns integer language sql immutable set search_path = '' as $$
  select count(*)::int from generate_series(p_start, p_end, interval '1 day') d where extract(isodow from d) < 6;
$$;

-- (Re)calculates every line of a draft run. Bonus, deductions and notes typed by the admin are kept.
create or replace function dreampulse_private.calculate_payroll(p_run uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  r dreampulse.payroll_runs;
  st dreampulse.payroll_settings;
  e record;
  v_rate dreampulse.pay_rates;
  v_regular int;
  v_ot int;
  v_paid_days numeric;
  v_unpaid_days numeric;
  v_base numeric;
  v_ot_pay numeric;
  v_leave_pay numeric;
  v_leave_ded numeric;
  v_keep record;
  v_gross numeric;
begin
  select * into r from dreampulse.payroll_runs where id = p_run for update;
  st := dreampulse_private.payroll_settings_of(r.company_id);

  for e in
    select m.user_id from dreampulse.memberships m
    where m.company_id = r.company_id and m.role = 'employee'
      and (m.status = 'active' or exists (
        select 1 from dreampulse.attendance_days a where a.company_id = r.company_id and a.user_id = m.user_id
          and a.work_date between r.period_start and r.period_end and a.work_seconds > 0))
  loop
    select * into v_rate from dreampulse.pay_rates
    where company_id = r.company_id and user_id = e.user_id and effective_from <= r.period_end
    order by effective_from desc limit 1;
    if v_rate.id is null then
      delete from dreampulse.payroll_lines where run_id = r.id and user_id = e.user_id;
      continue;
    end if;

    -- Worked time, with weekly overtime above the threshold (0 turns overtime off).
    select coalesce(sum(case when st.overtime_weekly_hours > 0 then least(w.secs, st.overtime_weekly_hours * 3600) else w.secs end), 0)::int / 60,
           coalesce(sum(case when st.overtime_weekly_hours > 0 then greatest(w.secs - st.overtime_weekly_hours * 3600, 0) else 0 end), 0)::int / 60
    into v_regular, v_ot
    from (
      select date_trunc('week', a.work_date) wk, sum(a.work_seconds) secs
      from dreampulse.attendance_days a
      where a.company_id = r.company_id and a.user_id = e.user_id and a.work_date between r.period_start and r.period_end
      group by 1
    ) w;

    -- Approved leave inside the period, split into paid and unpaid days.
    select coalesce(sum(x.days) filter (where x.paid), 0), coalesce(sum(x.days) filter (where not x.paid), 0)
    into v_paid_days, v_unpaid_days
    from (
      select lr.days * dreampulse_private.weekdays_between(greatest(lr.starts_on, r.period_start), least(lr.ends_on, r.period_end))
               / greatest(dreampulse_private.weekdays_between(lr.starts_on, lr.ends_on), 1)::numeric as days,
             coalesce(lr.paid, lt.paid) as paid
      from dreampulse.leave_requests lr join dreampulse.leave_types lt on lt.id = lr.leave_type_id
      where lr.company_id = r.company_id and lr.user_id = e.user_id and lr.status = 'approved'
        and lr.starts_on <= r.period_end and lr.ends_on >= r.period_start
    ) x;
    v_paid_days := round(v_paid_days, 1);
    v_unpaid_days := round(v_unpaid_days, 1);

    if v_rate.pay_type = 'hourly' then
      v_base := round(v_regular / 60.0 * v_rate.amount, 2);
      v_ot_pay := round(v_ot / 60.0 * v_rate.amount * st.overtime_multiplier, 2);
      v_leave_pay := round(v_paid_days * st.leave_hours_per_day * v_rate.amount, 2);
      v_leave_ded := 0;
    else
      -- Salaried: fixed pay, no overtime; unpaid leave is deducted at a working-day rate (260 a year).
      v_regular := v_regular + v_ot;
      v_ot := 0;
      v_base := dreampulse_private.monthly_pay_for(v_rate.amount, r.period_start, r.period_end);
      v_ot_pay := 0;
      v_leave_pay := 0;
      v_leave_ded := least(round(v_unpaid_days * v_rate.amount * 12 / 260, 2), v_base);
    end if;

    select bonus, deductions, note into v_keep from dreampulse.payroll_lines where run_id = r.id and user_id = e.user_id;
    v_gross := v_base + v_ot_pay + v_leave_pay - v_leave_ded + coalesce(v_keep.bonus, 0);
    insert into dreampulse.payroll_lines (run_id, company_id, user_id, pay_type, rate, regular_minutes, overtime_minutes,
      paid_leave_days, unpaid_leave_days, base_pay, overtime_pay, leave_pay, leave_deduction, bonus, deductions, gross, net, note)
    values (r.id, r.company_id, e.user_id, v_rate.pay_type, v_rate.amount, v_regular, v_ot, v_paid_days, v_unpaid_days,
      v_base, v_ot_pay, v_leave_pay, v_leave_ded, coalesce(v_keep.bonus, 0), coalesce(v_keep.deductions, 0),
      v_gross, greatest(v_gross - coalesce(v_keep.deductions, 0), 0), v_keep.note)
    on conflict (run_id, user_id) do update set pay_type = excluded.pay_type, rate = excluded.rate,
      regular_minutes = excluded.regular_minutes, overtime_minutes = excluded.overtime_minutes,
      paid_leave_days = excluded.paid_leave_days, unpaid_leave_days = excluded.unpaid_leave_days,
      base_pay = excluded.base_pay, overtime_pay = excluded.overtime_pay, leave_pay = excluded.leave_pay,
      leave_deduction = excluded.leave_deduction, gross = excluded.gross, net = excluded.net;
  end loop;

  -- People who are no longer employees of the company leave the draft.
  delete from dreampulse.payroll_lines l where l.run_id = r.id and not exists (
    select 1 from dreampulse.memberships m where m.company_id = r.company_id and m.user_id = l.user_id and m.role = 'employee');

  perform dreampulse_private.payroll_totals(r.id);
end $$;
revoke all on function dreampulse_private.calculate_payroll(uuid) from public, anon, authenticated;

create or replace function dreampulse_private.payroll_totals(p_run uuid)
returns void language sql security definer set search_path = '' as $$
  update dreampulse.payroll_runs r set
    employees = coalesce(t.n, 0), total_hours = coalesce(t.hours, 0), total_gross = coalesce(t.gross, 0), total_net = coalesce(t.net, 0)
  from (select count(*) n, round(sum(regular_minutes + overtime_minutes) / 60.0, 2) hours, sum(gross) gross, sum(net) net
        from dreampulse.payroll_lines where run_id = p_run) t
  where r.id = p_run;
$$;
revoke all on function dreampulse_private.payroll_totals(uuid) from public, anon, authenticated;

create or replace function dreampulse.create_payroll_run(p_company uuid, p_start date, p_end date, p_note text default null)
returns dreampulse.payroll_runs language plpgsql security definer set search_path = '' as $$
declare v dreampulse.payroll_runs;
begin
  perform dreampulse_private.require_admin(p_company);
  perform dreampulse_private.require_feature(p_company, 'payroll');
  if p_start is null or p_end is null or p_end < p_start then
    perform dreampulse_private.fail('invalid_period', 'Choose a period that ends after it starts.');
  end if;
  if p_end - p_start > 62 then
    perform dreampulse_private.fail('invalid_period', 'A pay run covers at most two months.');
  end if;
  if p_start > dreampulse_private.local_date(p_company, now()) then
    perform dreampulse_private.fail('invalid_period', 'A pay run cannot start in the future.');
  end if;
  perform 1 from dreampulse.companies where id = p_company for update;
  if exists (select 1 from dreampulse.payroll_runs where company_id = p_company
             and period_start <= p_end and period_end >= p_start) then
    perform dreampulse_private.fail('overlap', 'Another pay run already covers part of these dates.');
  end if;
  insert into dreampulse.payroll_runs (company_id, period_start, period_end, currency, note, created_by)
  values (p_company, p_start, p_end, (dreampulse_private.payroll_settings_of(p_company)).currency,
          nullif(trim(coalesce(p_note, '')), ''), auth.uid())
  returning * into v;
  perform dreampulse_private.calculate_payroll(v.id);
  select * into v from dreampulse.payroll_runs where id = v.id;
  perform dreampulse_private.audit(p_company, 'payroll.create', 'payroll_run', v.id::text, null, null,
    jsonb_build_object('from', p_start, 'to', p_end));
  return v;
end $$;
revoke all on function dreampulse.create_payroll_run(uuid, date, date, text) from public, anon;
grant execute on function dreampulse.create_payroll_run(uuid, date, date, text) to authenticated;

create or replace function dreampulse_private.payroll_run_for_admin(p_run uuid)
returns dreampulse.payroll_runs language plpgsql security definer set search_path = '' as $$
declare v dreampulse.payroll_runs;
begin
  select * into v from dreampulse.payroll_runs where id = p_run for update;
  if v.id is null then perform dreampulse_private.fail('not_found', 'Pay run not found.'); end if;
  perform dreampulse_private.require_admin(v.company_id);
  perform dreampulse_private.require_feature(v.company_id, 'payroll');
  return v;
end $$;
revoke all on function dreampulse_private.payroll_run_for_admin(uuid) from public, anon, authenticated;

create or replace function dreampulse.recalculate_payroll_run(p_run uuid)
returns dreampulse.payroll_runs language plpgsql security definer set search_path = '' as $$
declare v dreampulse.payroll_runs := dreampulse_private.payroll_run_for_admin(p_run);
begin
  if v.status <> 'draft' then perform dreampulse_private.fail('invalid_state', 'Only draft pay runs can be recalculated.'); end if;
  update dreampulse.payroll_runs set currency = (dreampulse_private.payroll_settings_of(v.company_id)).currency where id = p_run;
  perform dreampulse_private.calculate_payroll(p_run);
  select * into v from dreampulse.payroll_runs where id = p_run;
  return v;
end $$;
revoke all on function dreampulse.recalculate_payroll_run(uuid) from public, anon;
grant execute on function dreampulse.recalculate_payroll_run(uuid) to authenticated;

create or replace function dreampulse.update_payroll_line(p_line uuid, p_bonus numeric, p_deductions numeric, p_note text default null)
returns dreampulse.payroll_lines language plpgsql security definer set search_path = '' as $$
declare
  l dreampulse.payroll_lines;
  v dreampulse.payroll_runs;
  v_gross numeric;
begin
  select * into l from dreampulse.payroll_lines where id = p_line;
  if l.id is null then perform dreampulse_private.fail('not_found', 'Pay line not found.'); end if;
  v := dreampulse_private.payroll_run_for_admin(l.run_id);
  if v.status <> 'draft' then perform dreampulse_private.fail('invalid_state', 'Approved pay runs cannot be changed. Reopen it first.'); end if;
  if coalesce(p_bonus, 0) < 0 or coalesce(p_deductions, 0) < 0 or coalesce(p_bonus, 0) > 10000000 or coalesce(p_deductions, 0) > 10000000 then
    perform dreampulse_private.fail('invalid_amount', 'Bonus and deductions are 0 or more.');
  end if;
  v_gross := l.base_pay + l.overtime_pay + l.leave_pay - l.leave_deduction + round(coalesce(p_bonus, 0), 2);
  update dreampulse.payroll_lines set bonus = round(coalesce(p_bonus, 0), 2), deductions = round(coalesce(p_deductions, 0), 2),
    note = nullif(left(trim(coalesce(p_note, '')), 300), ''), gross = v_gross,
    net = greatest(v_gross - round(coalesce(p_deductions, 0), 2), 0)
  where id = p_line returning * into l;
  perform dreampulse_private.payroll_totals(l.run_id);
  return l;
end $$;
revoke all on function dreampulse.update_payroll_line(uuid, numeric, numeric, text) from public, anon;
grant execute on function dreampulse.update_payroll_line(uuid, numeric, numeric, text) to authenticated;

-- draft -> approved -> paid; approved can be reopened; drafts can be deleted.
create or replace function dreampulse.set_payroll_status(p_run uuid, p_status text)
returns dreampulse.payroll_runs language plpgsql security definer set search_path = '' as $$
declare v dreampulse.payroll_runs := dreampulse_private.payroll_run_for_admin(p_run);
begin
  if p_status = 'approved' and v.status = 'draft' then
    if v.employees = 0 then perform dreampulse_private.fail('empty', 'Add pay rates first: this pay run has nobody to pay.'); end if;
    update dreampulse.payroll_runs set status = 'approved', approved_by = auth.uid(), approved_at = now() where id = p_run returning * into v;
  elsif p_status = 'paid' and v.status = 'approved' then
    update dreampulse.payroll_runs set status = 'paid', paid_by = auth.uid(), paid_at = now() where id = p_run returning * into v;
  elsif p_status = 'draft' and v.status = 'approved' then
    update dreampulse.payroll_runs set status = 'draft', approved_by = null, approved_at = null where id = p_run returning * into v;
  else
    perform dreampulse_private.fail('invalid_state', format('A %s pay run cannot become %s.', v.status, p_status));
  end if;
  perform dreampulse_private.audit(v.company_id, 'payroll.' || p_status, 'payroll_run', v.id::text, null, null,
    jsonb_build_object('from', v.period_start, 'to', v.period_end, 'total_net', v.total_net));
  return v;
end $$;
revoke all on function dreampulse.set_payroll_status(uuid, text) from public, anon;
grant execute on function dreampulse.set_payroll_status(uuid, text) to authenticated;

create or replace function dreampulse.delete_payroll_run(p_run uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v dreampulse.payroll_runs := dreampulse_private.payroll_run_for_admin(p_run);
begin
  if v.status <> 'draft' then perform dreampulse_private.fail('invalid_state', 'Only draft pay runs can be deleted.'); end if;
  delete from dreampulse.payroll_runs where id = p_run;
  perform dreampulse_private.audit(v.company_id, 'payroll.delete', 'payroll_run', v.id::text, null, null,
    jsonb_build_object('from', v.period_start, 'to', v.period_end));
end $$;
revoke all on function dreampulse.delete_payroll_run(uuid) from public, anon;
grant execute on function dreampulse.delete_payroll_run(uuid) to authenticated;
