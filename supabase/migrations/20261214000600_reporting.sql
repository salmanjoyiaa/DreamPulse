-- Aggregates for admin pages and exports. PostgREST caps responses at 1000 rows, so totals over
-- ranges are computed here. All functions are SECURITY INVOKER: row-level security applies, so an
-- admin aggregates their company and an employee only ever aggregates their own rows.

create or replace function dreampulse.project_hours(p_company uuid, p_from timestamptz, p_to timestamptz)
returns table (project_id uuid, seconds bigint, people bigint)
language sql stable security invoker set search_path = '' as $$
  select e.project_id,
         sum(extract(epoch from (least(coalesce(e.ended_at, now()), p_to) - greatest(e.started_at, p_from))))::bigint,
         count(distinct e.user_id)
  from dreampulse.time_entries e
  where e.company_id = p_company and e.kind = 'work' and e.project_id is not null
    and e.started_at < p_to and coalesce(e.ended_at, now()) > p_from
  group by e.project_id
$$;

-- Category of an app or domain from the company's rules (exact match, case-insensitive; a site rule
-- also matches its subdomains).
create or replace function dreampulse_private.activity_category(p_company uuid, p_kind text, p_name text)
returns text language sql stable security invoker set search_path = '' as $$
  select coalesce((
    select r.category from dreampulse.app_rules r
    where r.company_id = p_company and r.kind = p_kind
      and (lower(r.pattern) = lower(p_name) or (p_kind = 'site' and lower(p_name) like '%.' || lower(r.pattern)))
    order by length(r.pattern) desc limit 1
  ), 'unclassified')
$$;
grant execute on function dreampulse_private.activity_category(uuid, text, text) to authenticated;

create or replace function dreampulse.activity_summary(p_company uuid, p_from date, p_to date, p_user uuid default null)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with apps as (
    select a.app_name as name, sum(a.seconds)::bigint as seconds, count(distinct a.user_id) as people
    from dreampulse.app_usage a
    where a.company_id = p_company and a.day between p_from and p_to and (p_user is null or a.user_id = p_user)
    group by a.app_name
  ), sites as (
    select s.domain as name, sum(s.seconds)::bigint as seconds, count(distinct s.user_id) as people
    from dreampulse.site_usage s
    where s.company_id = p_company and s.day between p_from and p_to and (p_user is null or s.user_id = p_user)
    group by s.domain
  ), heat as (
    select extract(isodow from a.day)::int - 1 as dow, a.hour, sum(a.seconds)::bigint as seconds
    from dreampulse.app_usage a
    where a.company_id = p_company and a.day between p_from and p_to and (p_user is null or a.user_id = p_user)
    group by 1, 2
  )
  select jsonb_build_object(
    'apps', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'seconds', seconds, 'people', people,
              'category', dreampulse_private.activity_category(p_company, 'app', name)) order by seconds desc) from apps), '[]'::jsonb),
    'sites', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'seconds', seconds, 'people', people,
              'category', dreampulse_private.activity_category(p_company, 'site', name)) order by seconds desc) from sites), '[]'::jsonb),
    'heatmap', coalesce((select jsonb_agg(jsonb_build_object('dow', dow, 'hour', hour, 'seconds', seconds)) from heat), '[]'::jsonb)
  )
$$;

-- Per person totals over a date range, from the daily rollup.
create or replace function dreampulse.attendance_summary(p_company uuid, p_from date, p_to date)
returns table (user_id uuid, days_worked bigint, work_seconds bigint, break_seconds bigint, idle_seconds bigint,
               goal_seconds bigint, late_days bigint, late_minutes bigint, missing_clock_outs bigint, leave_days bigint, absent_days bigint)
language sql stable security invoker set search_path = '' as $$
  select a.user_id,
         count(*) filter (where a.first_in is not null),
         sum(a.work_seconds)::bigint, sum(a.break_seconds)::bigint, sum(a.idle_seconds)::bigint, sum(a.goal_seconds)::bigint,
         count(*) filter (where a.late_minutes > 0), sum(a.late_minutes)::bigint,
         count(*) filter (where a.status = 'missing_clock_out'),
         count(*) filter (where a.status = 'leave'), count(*) filter (where a.status = 'absent')
  from dreampulse.attendance_days a
  where a.company_id = p_company and a.work_date between p_from and p_to
  group by a.user_id
$$;

-- Company totals per day, for trend charts.
create or replace function dreampulse.attendance_daily(p_company uuid, p_from date, p_to date)
returns table (work_date date, work_seconds bigint, goal_seconds bigint, people bigint, late bigint, on_leave bigint)
language sql stable security invoker set search_path = '' as $$
  select a.work_date, sum(a.work_seconds)::bigint, sum(a.goal_seconds)::bigint,
         count(*) filter (where a.first_in is not null), count(*) filter (where a.late_minutes > 0),
         count(*) filter (where a.status = 'leave')
  from dreampulse.attendance_days a
  where a.company_id = p_company and a.work_date between p_from and p_to
  group by a.work_date order by a.work_date
$$;

grant execute on function dreampulse.attendance_daily(uuid, date, date) to authenticated;
grant execute on function dreampulse.project_hours(uuid, timestamptz, timestamptz) to authenticated;
grant execute on function dreampulse.activity_summary(uuid, date, date, uuid) to authenticated;
grant execute on function dreampulse.attendance_summary(uuid, date, date) to authenticated;

notify pgrst, 'reload schema';
