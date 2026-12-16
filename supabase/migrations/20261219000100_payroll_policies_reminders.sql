-- Complete payroll: weekly, monthly and hourly pay, company pay policies (late arrival, absence, short
-- days) and payroll reminders for the admin.
--
-- Policies are charged per pay run from attendance and listed on the payslip with their reason, so an
-- employee always sees why an amount was taken off. An admin can waive them for one person.

-- ===========================================================================
-- Weekly pay
-- ===========================================================================
alter table dreampulse.pay_rates drop constraint if exists pay_rates_pay_type_check;
alter table dreampulse.pay_rates add constraint pay_rates_pay_type_check check (pay_type in ('hourly', 'weekly', 'monthly'));
alter table dreampulse.payroll_lines drop constraint if exists payroll_lines_pay_type_check;
alter table dreampulse.payroll_lines add constraint payroll_lines_pay_type_check check (pay_type in ('hourly', 'weekly', 'monthly'));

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
  if p_pay_type is null or p_pay_type not in ('hourly', 'weekly', 'monthly') then
    perform dreampulse_private.fail('invalid_pay_type', 'Choose hourly, weekly or monthly pay.');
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

-- ===========================================================================
-- Settings: automatic pay run reminders
-- ===========================================================================
alter table dreampulse.payroll_settings
  add column if not exists remind_admin boolean not null default true,
  add column if not exists remind_days_before smallint not null default 2 check (remind_days_before between 0 and 14);

create or replace function dreampulse_private.payroll_settings_of(p_company uuid)
returns dreampulse.payroll_settings language plpgsql stable security definer set search_path = '' as $$
declare v dreampulse.payroll_settings;
begin
  select * into v from dreampulse.payroll_settings where company_id = p_company;
  if v.company_id is null then
    v.company_id := p_company;
    v.currency := 'USD';
    v.pay_frequency := 'monthly';
    v.overtime_weekly_hours := 40;
    v.overtime_multiplier := 1.5;
    v.leave_hours_per_day := 8;
    v.updated_at := now();
    v.remind_admin := true;
    v.remind_days_before := 2;
  end if;
  return v;
end $$;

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
                                           leave_hours_per_day, updated_at, updated_by, remind_admin, remind_days_before)
  values (p_company,
          upper(coalesce(s->>'currency', cur.currency)),
          coalesce(s->>'pay_frequency', cur.pay_frequency),
          coalesce((s->>'overtime_weekly_hours')::numeric, cur.overtime_weekly_hours),
          coalesce((s->>'overtime_multiplier')::numeric, cur.overtime_multiplier),
          coalesce((s->>'leave_hours_per_day')::numeric, cur.leave_hours_per_day),
          now(), auth.uid(),
          coalesce((s->>'remind_admin')::boolean, cur.remind_admin),
          coalesce((s->>'remind_days_before')::smallint, cur.remind_days_before))
  on conflict (company_id) do update set
    currency = excluded.currency, pay_frequency = excluded.pay_frequency,
    overtime_weekly_hours = excluded.overtime_weekly_hours, overtime_multiplier = excluded.overtime_multiplier,
    leave_hours_per_day = excluded.leave_hours_per_day, updated_at = now(), updated_by = auth.uid(),
    remind_admin = excluded.remind_admin, remind_days_before = excluded.remind_days_before
  returning * into v;
  perform dreampulse_private.audit(p_company, 'payroll.settings', 'company', p_company::text, null, null, to_jsonb(v) - 'updated_by');
  return v;
end $$;

-- ===========================================================================
-- Pay policies
-- ===========================================================================
create table if not exists dreampulse.payroll_policies (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 80),
  kind text not null check (kind in ('late', 'absence', 'short_hours')),
  -- fixed: an amount each time; per_minute: an amount per minute; day_percent: a share of one day's pay;
  -- lost_time: the person's own pay for the minutes missed.
  charge text not null check (charge in ('fixed', 'per_minute', 'day_percent', 'lost_time')),
  amount numeric(12, 2) not null default 0 check (amount >= 0 and amount <= 10000000),
  grace_minutes integer not null default 0 check (grace_minutes between 0 and 480),
  free_times integer not null default 0 check (free_times between 0 and 31),
  every_times integer not null default 1 check (every_times between 1 and 31),
  max_amount numeric(12, 2) check (max_amount is null or max_amount > 0),
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind <> 'absence' or charge in ('fixed', 'day_percent')),
  check (charge <> 'day_percent' or amount <= 300),
  check (charge = 'lost_time' or amount > 0)
);
create index if not exists payroll_policies_company_idx on dreampulse.payroll_policies (company_id, created_at);

create table if not exists dreampulse.payroll_reminders (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references dreampulse.companies(id) on delete cascade,
  title text not null check (length(trim(title)) between 2 and 120),
  cadence text not null check (cadence in ('weekly', 'monthly')),
  weekday smallint check (weekday between 1 and 7),       -- 1 = Monday
  month_day smallint check (month_day between 1 and 31),  -- 31 = last day of shorter months
  active boolean not null default true,
  done_through date,                                      -- last occurrence the admin marked as done
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check ((cadence = 'weekly' and weekday is not null and month_day is null)
      or (cadence = 'monthly' and month_day is not null and weekday is null))
);
create index if not exists payroll_reminders_company_idx on dreampulse.payroll_reminders (company_id, created_at);

alter table dreampulse.payroll_policies enable row level security;
alter table dreampulse.payroll_policies force row level security;
alter table dreampulse.payroll_reminders enable row level security;
alter table dreampulse.payroll_reminders force row level security;
-- Employees can read the rules that affect their pay.
drop policy if exists payroll_policies_read on dreampulse.payroll_policies;
create policy payroll_policies_read on dreampulse.payroll_policies for select to authenticated
  using (dreampulse_private.is_admin(company_id) or (active and dreampulse_private.is_member(company_id)));
drop policy if exists payroll_reminders_read on dreampulse.payroll_reminders;
create policy payroll_reminders_read on dreampulse.payroll_reminders for select to authenticated
  using (dreampulse_private.is_admin(company_id));
revoke all on dreampulse.payroll_policies, dreampulse.payroll_reminders from public, anon, authenticated;
grant select on dreampulse.payroll_policies, dreampulse.payroll_reminders to authenticated;
grant all on dreampulse.payroll_policies, dreampulse.payroll_reminders to service_role;

-- Creates (p_id null) or updates a policy.
create or replace function dreampulse.save_payroll_policy(p_company uuid, p_policy jsonb, p_id uuid default null)
returns dreampulse.payroll_policies language plpgsql security definer set search_path = '' as $$
declare
  v dreampulse.payroll_policies;
  s jsonb := coalesce(p_policy, '{}'::jsonb);
begin
  perform dreampulse_private.require_admin(p_company);
  perform dreampulse_private.require_feature(p_company, 'payroll');
  if p_id is not null then
    select * into v from dreampulse.payroll_policies where id = p_id and company_id = p_company for update;
    if v.id is null then perform dreampulse_private.fail('not_found', 'That policy no longer exists.'); end if;
  elsif (select count(*) from dreampulse.payroll_policies where company_id = p_company) >= 50 then
    perform dreampulse_private.fail('too_many', 'A company can have up to 50 pay policies.');
  end if;
  v.name := trim(coalesce(s->>'name', v.name, ''));
  v.kind := coalesce(s->>'kind', v.kind);
  v.charge := coalesce(s->>'charge', v.charge);
  v.amount := round(coalesce((s->>'amount')::numeric, v.amount, 0), 2);
  v.grace_minutes := coalesce((s->>'grace_minutes')::int, v.grace_minutes, 0);
  v.free_times := coalesce((s->>'free_times')::int, v.free_times, 0);
  v.every_times := coalesce((s->>'every_times')::int, v.every_times, 1);
  v.max_amount := case when s ? 'max_amount' then (s->>'max_amount')::numeric else v.max_amount end;
  v.active := coalesce((s->>'active')::boolean, v.active, true);
  if length(v.name) not between 2 and 80 then perform dreampulse_private.fail('invalid_name', 'Give the policy a name.'); end if;
  if v.kind is null or v.kind not in ('late', 'absence', 'short_hours') then
    perform dreampulse_private.fail('invalid_kind', 'Choose what the policy is about.');
  end if;
  if v.charge is null or v.charge not in ('fixed', 'per_minute', 'day_percent', 'lost_time')
     or (v.kind = 'absence' and v.charge not in ('fixed', 'day_percent')) then
    perform dreampulse_private.fail('invalid_charge', 'Choose how the policy is charged.');
  end if;
  if v.charge = 'lost_time' then v.amount := 0;
  elsif v.amount <= 0 or v.amount > 10000000 or (v.charge = 'day_percent' and v.amount > 300) then
    perform dreampulse_private.fail('invalid_amount', 'Enter an amount above 0. A share of a day can be at most 300%.');
  end if;
  if v.charge in ('per_minute', 'lost_time') then v.every_times := 1; end if;
  if v.kind = 'absence' then v.grace_minutes := 0; end if;
  if v.grace_minutes not between 0 and 480 or v.free_times not between 0 and 31 or v.every_times not between 1 and 31
     or coalesce(v.max_amount, 1) <= 0 then
    perform dreampulse_private.fail('invalid_rule', 'Check the grace time, free times and limit.');
  end if;

  if p_id is null then
    insert into dreampulse.payroll_policies (company_id, name, kind, charge, amount, grace_minutes, free_times, every_times, max_amount, active, created_by)
    values (p_company, v.name, v.kind, v.charge, v.amount, v.grace_minutes, v.free_times, v.every_times, v.max_amount, v.active, auth.uid())
    returning * into v;
  else
    update dreampulse.payroll_policies set name = v.name, kind = v.kind, charge = v.charge, amount = v.amount,
      grace_minutes = v.grace_minutes, free_times = v.free_times, every_times = v.every_times, max_amount = v.max_amount,
      active = v.active, updated_at = now()
    where id = p_id returning * into v;
  end if;
  perform dreampulse_private.audit(p_company, case when p_id is null then 'payroll.policy.create' else 'payroll.policy.update' end,
    'payroll_policy', v.id::text, null, null, to_jsonb(v) - 'created_by' - 'company_id');
  return v;
end $$;

-- Pay runs that were already calculated keep the charges they recorded.
create or replace function dreampulse.delete_payroll_policy(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v dreampulse.payroll_policies;
begin
  select * into v from dreampulse.payroll_policies where id = p_id;
  if v.id is null or not dreampulse_private.is_admin(v.company_id) then
    perform dreampulse_private.fail('not_found', 'That policy no longer exists.');
  end if;
  perform dreampulse_private.require_feature(v.company_id, 'payroll');
  delete from dreampulse.payroll_policies where id = p_id;
  perform dreampulse_private.audit(v.company_id, 'payroll.policy.delete', 'payroll_policy', p_id::text, null, null, jsonb_build_object('name', v.name));
end $$;

create or replace function dreampulse.save_payroll_reminder(p_company uuid, p_title text, p_cadence text, p_day int, p_active boolean default true, p_id uuid default null)
returns dreampulse.payroll_reminders language plpgsql security definer set search_path = '' as $$
declare v dreampulse.payroll_reminders;
begin
  perform dreampulse_private.require_admin(p_company);
  perform dreampulse_private.require_feature(p_company, 'payroll');
  if length(trim(coalesce(p_title, ''))) not between 2 and 120 then
    perform dreampulse_private.fail('invalid_title', 'Write what you want to be reminded about.');
  end if;
  if p_cadence is null or p_cadence not in ('weekly', 'monthly') or p_day is null or p_day < 1
     or p_day > (case p_cadence when 'weekly' then 7 else 31 end) then
    perform dreampulse_private.fail('invalid_day', 'Choose the day for this reminder.');
  end if;
  if p_id is null then
    if (select count(*) from dreampulse.payroll_reminders where company_id = p_company) >= 50 then
      perform dreampulse_private.fail('too_many', 'A company can have up to 50 reminders.');
    end if;
    insert into dreampulse.payroll_reminders (company_id, title, cadence, weekday, month_day, active, created_by)
    values (p_company, trim(p_title), p_cadence, case when p_cadence = 'weekly' then p_day end,
            case when p_cadence = 'monthly' then p_day end, coalesce(p_active, true), auth.uid())
    returning * into v;
  else
    update dreampulse.payroll_reminders set title = trim(p_title), cadence = p_cadence,
      weekday = case when p_cadence = 'weekly' then p_day end, month_day = case when p_cadence = 'monthly' then p_day end,
      active = coalesce(p_active, true)
    where id = p_id and company_id = p_company returning * into v;
    if v.id is null then perform dreampulse_private.fail('not_found', 'That reminder no longer exists.'); end if;
  end if;
  perform dreampulse_private.audit(p_company, case when p_id is null then 'payroll.reminder.create' else 'payroll.reminder.update' end,
    'payroll_reminder', v.id::text, null, null, jsonb_build_object('title', v.title, 'cadence', v.cadence, 'day', p_day, 'active', v.active));
  return v;
end $$;

create or replace function dreampulse.delete_payroll_reminder(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v dreampulse.payroll_reminders;
begin
  select * into v from dreampulse.payroll_reminders where id = p_id;
  if v.id is null or not dreampulse_private.is_admin(v.company_id) then
    perform dreampulse_private.fail('not_found', 'That reminder no longer exists.');
  end if;
  delete from dreampulse.payroll_reminders where id = p_id;
  perform dreampulse_private.audit(v.company_id, 'payroll.reminder.delete', 'payroll_reminder', p_id::text, null, null, jsonb_build_object('title', v.title));
end $$;

-- Marks one occurrence (and any before it) as done; the reminder returns on its next day.
create or replace function dreampulse.complete_payroll_reminder(p_id uuid, p_date date)
returns void language plpgsql security definer set search_path = '' as $$
declare v dreampulse.payroll_reminders;
begin
  select * into v from dreampulse.payroll_reminders where id = p_id for update;
  if v.id is null or not dreampulse_private.is_admin(v.company_id) then
    perform dreampulse_private.fail('not_found', 'That reminder no longer exists.');
  end if;
  if p_date is null or p_date > dreampulse_private.local_date(v.company_id, now()) + 31 then
    perform dreampulse_private.fail('invalid_day', 'That date is too far ahead.');
  end if;
  update dreampulse.payroll_reminders set done_through = greatest(coalesce(done_through, p_date), p_date) where id = p_id;
end $$;

-- ===========================================================================
-- Pay lines: attendance facts and policy charges
-- ===========================================================================
alter table dreampulse.payroll_lines
  add column if not exists late_count integer not null default 0,
  add column if not exists late_minutes integer not null default 0,
  add column if not exists absent_days integer not null default 0,
  add column if not exists short_minutes integer not null default 0,
  add column if not exists expected_minutes integer not null default 0,
  add column if not exists fines numeric(14, 2) not null default 0 check (fines >= 0),
  add column if not exists fine_details jsonb not null default '[]'::jsonb,
  add column if not exists fines_waived boolean not null default false;
alter table dreampulse.payroll_runs add column if not exists total_fines numeric(14, 2) not null default 0;

-- One working day's pay: 260 working days a year for a monthly salary, 5 days for a weekly one.
create or replace function dreampulse_private.day_pay(p_type text, p_amount numeric, p_hours_per_day numeric)
returns numeric language sql immutable set search_path = '' as $$
  select case p_type when 'hourly' then p_amount * p_hours_per_day when 'weekly' then p_amount / 5 else p_amount * 12 / 260 end;
$$;

do $$ begin
  create type dreampulse_private.payroll_day_facts as (late integer[], short integer[], absent integer, expected_minutes integer);
exception when duplicate_object then null; end $$;

-- What happened in a period, day by day: minutes late, minutes short of the timetable, and days missed.
-- Only finished days with a timetable count; holidays, approved leave and days before joining do not.
-- Neither do days before the person first clocked in (or, if they never have, before anyone in the company
-- did): nobody is absent from an app they were not using yet.
create or replace function dreampulse_private.payroll_facts(p_company uuid, p_user uuid, p_start date, p_end date)
returns dreampulse_private.payroll_day_facts language sql stable security definer set search_path = '' as $$
  with span as (
    select greatest(p_start, (m.joined_at at time zone dreampulse_private.company_tz(p_company))::date,
             coalesce((select min(f.work_date) from dreampulse.attendance_days f where f.company_id = p_company and f.user_id = p_user and f.first_in is not null),
                      (select min(f.work_date) from dreampulse.attendance_days f where f.company_id = p_company and f.first_in is not null),
                      p_end + 1)) as d1,
           least(p_end, dreampulse_private.local_date(p_company, now()) - 1) as d2
    from dreampulse.memberships m where m.company_id = p_company and m.user_id = p_user
  ),
  days as (
    select g::date as d, a.first_in, a.status, coalesce(a.late_minutes, 0) as late_minutes, coalesce(a.work_seconds, 0) as work_seconds,
           greatest(0, extract(epoch from (s.ends_at - s.starts_at))::int
                       + case when s.ends_at <= s.starts_at then 86400 else 0 end - s.break_minutes * 60) as goal,
           exists (select 1 from dreampulse.leave_requests lr where lr.company_id = p_company and lr.user_id = p_user
                   and lr.status = 'approved' and g::date between lr.starts_on and lr.ends_on) as on_leave
    from span, generate_series(span.d1, span.d2, interval '1 day') g
    cross join lateral dreampulse_private.shift_on(p_company, p_user, g::date) s
    left join dreampulse.attendance_days a on a.company_id = p_company and a.user_id = p_user and a.work_date = g::date
    where s.id is not null
      and not exists (select 1 from dreampulse.holidays h where h.company_id = p_company and h.on_date = g::date)
  )
  select row(
    coalesce(array_agg(late_minutes order by d) filter (where late_minutes > 0 and not on_leave), '{}'),
    coalesce(array_agg((goal - work_seconds) / 60 order by d) filter (where status = 'complete' and not on_leave and goal - work_seconds >= 60), '{}'),
    count(*) filter (where first_in is null and not on_leave and coalesce(status, 'absent') = 'absent'),
    coalesce(sum(goal) filter (where not on_leave), 0) / 60
  )::dreampulse_private.payroll_day_facts
  from days;
$$;

-- What each active policy charges for those days. Hourly employees are already unpaid for time they did
-- not work, so charges based on lost pay (missed time, a share of a missed or short day) skip them.
create or replace function dreampulse_private.payroll_charges(p_company uuid, p_type text, p_rate numeric, p_hours numeric,
                                                              p_facts dreampulse_private.payroll_day_facts)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  p dreampulse.payroll_policies;
  v_out jsonb := '[]'::jsonb;
  v_day numeric := dreampulse_private.day_pay(p_type, p_rate, p_hours);
  v_list int[];
  v_times int;
  v_minutes int;
  v_amount numeric;
begin
  for p in select * from dreampulse.payroll_policies where company_id = p_company and active order by created_at, id loop
    if p_type = 'hourly' and (p.charge = 'lost_time' or (p.charge = 'day_percent' and p.kind <> 'late')) then continue; end if;
    v_list := case p.kind when 'late' then p_facts.late when 'short_hours' then p_facts.short
                          else array_fill(0, array[coalesce(p_facts.absent, 0)]) end;
    select count(*), coalesce(sum(t.m), 0) into v_times, v_minutes from (
      select x.m, row_number() over (order by x.n) as rn
      from unnest(v_list) with ordinality x(m, n)
      where p.kind = 'absence' or x.m > p.grace_minutes
    ) t where t.rn > p.free_times;
    if v_times = 0 then continue; end if;
    v_amount := round(case p.charge
      when 'fixed' then (v_times / p.every_times) * p.amount
      when 'day_percent' then (v_times / p.every_times) * v_day * p.amount / 100
      when 'per_minute' then v_minutes * p.amount
      else v_minutes / 60.0 * v_day / p_hours end, 2);
    v_amount := least(v_amount, coalesce(p.max_amount, v_amount));
    if v_amount > 0 then
      v_out := v_out || jsonb_build_object('policy', p.id, 'name', p.name, 'kind', p.kind, 'times', v_times, 'minutes', v_minutes, 'amount', v_amount);
    end if;
  end loop;
  return v_out;
end $$;
revoke all on function dreampulse_private.day_pay(text, numeric, numeric) from public, anon;
revoke all on function dreampulse_private.payroll_facts(uuid, uuid, date, date) from public, anon, authenticated;
revoke all on function dreampulse_private.payroll_charges(uuid, text, numeric, numeric, dreampulse_private.payroll_day_facts) from public, anon, authenticated;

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
  d dreampulse_private.payroll_day_facts;
  v_fines numeric;
  v_detail jsonb;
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
      -- Salaried (weekly or monthly): fixed pay, no overtime; unpaid leave is deducted at a working day's pay.
      v_regular := v_regular + v_ot;
      v_ot := 0;
      v_base := case v_rate.pay_type
        when 'weekly' then round(v_rate.amount * (r.period_end - r.period_start + 1) / 7.0, 2)
        else dreampulse_private.monthly_pay_for(v_rate.amount, r.period_start, r.period_end) end;
      v_ot_pay := 0;
      v_leave_pay := 0;
      v_leave_ded := least(round(v_unpaid_days * dreampulse_private.day_pay(v_rate.pay_type, v_rate.amount, st.leave_hours_per_day), 2), v_base);
    end if;

    -- Lateness, absence and short days, and what the active policies charge for them.
    d := dreampulse_private.payroll_facts(r.company_id, e.user_id, r.period_start, r.period_end);
    v_detail := dreampulse_private.payroll_charges(r.company_id, v_rate.pay_type, v_rate.amount, st.leave_hours_per_day, d);
    select coalesce(sum((x ->> 'amount')::numeric), 0) into v_fines from jsonb_array_elements(v_detail) x;

    select bonus, deductions, note, fines_waived into v_keep from dreampulse.payroll_lines where run_id = r.id and user_id = e.user_id;
    v_gross := v_base + v_ot_pay + v_leave_pay - v_leave_ded + coalesce(v_keep.bonus, 0);
    insert into dreampulse.payroll_lines (run_id, company_id, user_id, pay_type, rate, regular_minutes, overtime_minutes,
      paid_leave_days, unpaid_leave_days, base_pay, overtime_pay, leave_pay, leave_deduction, bonus, deductions, gross, net, note,
      late_count, late_minutes, absent_days, short_minutes, expected_minutes, fines, fine_details)
    values (r.id, r.company_id, e.user_id, v_rate.pay_type, v_rate.amount, v_regular, v_ot, v_paid_days, v_unpaid_days,
      v_base, v_ot_pay, v_leave_pay, v_leave_ded, coalesce(v_keep.bonus, 0), coalesce(v_keep.deductions, 0),
      v_gross, greatest(v_gross - coalesce(v_keep.deductions, 0) - case when coalesce(v_keep.fines_waived, false) then 0 else v_fines end, 0), v_keep.note,
      cardinality(d.late), coalesce((select sum(x) from unnest(d.late) x), 0), d.absent, coalesce((select sum(x) from unnest(d.short) x), 0),
      d.expected_minutes, v_fines, v_detail)
    on conflict (run_id, user_id) do update set pay_type = excluded.pay_type, rate = excluded.rate,
      regular_minutes = excluded.regular_minutes, overtime_minutes = excluded.overtime_minutes,
      paid_leave_days = excluded.paid_leave_days, unpaid_leave_days = excluded.unpaid_leave_days,
      base_pay = excluded.base_pay, overtime_pay = excluded.overtime_pay, leave_pay = excluded.leave_pay,
      leave_deduction = excluded.leave_deduction, gross = excluded.gross, net = excluded.net,
      late_count = excluded.late_count, late_minutes = excluded.late_minutes, absent_days = excluded.absent_days,
      short_minutes = excluded.short_minutes, expected_minutes = excluded.expected_minutes,
      fines = excluded.fines, fine_details = excluded.fine_details;
  end loop;

  -- People who are no longer employees of the company leave the draft.
  delete from dreampulse.payroll_lines l where l.run_id = r.id and not exists (
    select 1 from dreampulse.memberships m where m.company_id = r.company_id and m.user_id = l.user_id and m.role = 'employee');

  perform dreampulse_private.payroll_totals(r.id);
end $$;
create or replace function dreampulse_private.payroll_totals(p_run uuid)
returns void language sql security definer set search_path = '' as $$
  update dreampulse.payroll_runs r set
    employees = coalesce(t.n, 0), total_hours = coalesce(t.hours, 0), total_gross = coalesce(t.gross, 0), total_net = coalesce(t.net, 0),
    total_fines = coalesce(t.fines, 0)
  from (select count(*) n, round(sum(regular_minutes + overtime_minutes) / 60.0, 2) hours, sum(gross) gross, sum(net) net,
               sum(fines) filter (where not fines_waived) fines
        from dreampulse.payroll_lines where run_id = p_run) t
  where r.id = p_run;
$$;

drop function if exists dreampulse.update_payroll_line(uuid, numeric, numeric, text);
create or replace function dreampulse.update_payroll_line(p_line uuid, p_bonus numeric, p_deductions numeric, p_note text default null,
                                                          p_waive_fines boolean default null)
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
    fines_waived = coalesce(p_waive_fines, fines_waived),
    net = greatest(v_gross - round(coalesce(p_deductions, 0), 2) - case when coalesce(p_waive_fines, fines_waived) then 0 else fines end, 0)
  where id = p_line returning * into l;
  perform dreampulse_private.payroll_totals(l.run_id);
  return l;
end $$;
revoke all on function dreampulse.update_payroll_line(uuid, numeric, numeric, text, boolean) from public, anon;
grant execute on function dreampulse.update_payroll_line(uuid, numeric, numeric, text, boolean) to authenticated;


do $$
declare f text;
begin
  foreach f in array array[
    'dreampulse.save_payroll_policy(uuid, jsonb, uuid)', 'dreampulse.delete_payroll_policy(uuid)',
    'dreampulse.save_payroll_reminder(uuid, text, text, int, boolean, uuid)', 'dreampulse.delete_payroll_reminder(uuid)',
    'dreampulse.complete_payroll_reminder(uuid, date)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;

notify pgrst, 'reload schema';
