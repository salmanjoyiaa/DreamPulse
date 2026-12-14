-- Role claims in the JWT, login helpers, rate limiting, health history and platform metrics.

-- ---------------------------------------------------------------------------
-- Role claims: auth.users.raw_app_meta_data.dp = { sa: bool, admin: [company ids], member: [company ids] }
-- Read by the request proxy for fast route guards. Layouts re-check against the database and
-- RLS enforces every read, so a stale token can never widen access.
-- ---------------------------------------------------------------------------
create or replace function dreampulse_private.sync_role_claims(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  select jsonb_build_object(
    'sa', exists (select 1 from dreampulse.platform_admins where user_id = p_user),
    'admin', coalesce((select jsonb_agg(company_id) from dreampulse.memberships
                       where user_id = p_user and status = 'active' and role = 'admin'), '[]'::jsonb),
    'member', coalesce((select jsonb_agg(company_id) from dreampulse.memberships
                        where user_id = p_user and status = 'active'), '[]'::jsonb)
  ) into v;
  update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('dp', v)
  where id = p_user;
end $$;

create or replace function dreampulse_private.role_claims_trigger()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(current_setting('dreampulse.skip_claims', true), '') = 'on' then return null; end if;
  if tg_op in ('UPDATE', 'DELETE') then perform dreampulse_private.sync_role_claims(old.user_id); end if;
  if tg_op in ('INSERT', 'UPDATE') then perform dreampulse_private.sync_role_claims(new.user_id); end if;
  return null;
end $$;

create trigger memberships_claims after insert or update of role, status or delete on dreampulse.memberships
  for each row execute function dreampulse_private.role_claims_trigger();
create trigger platform_admins_claims after insert or delete on dreampulse.platform_admins
  for each row execute function dreampulse_private.role_claims_trigger();

-- Bulk refresh after seeding with claims sync disabled.
create or replace function dreampulse.refresh_role_claims(p_users uuid[])
returns int language plpgsql security definer set search_path = '' as $$
declare u uuid; n int := 0;
begin
  foreach u in array p_users loop
    perform dreampulse_private.sync_role_claims(u);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function dreampulse.refresh_role_claims(uuid[]) from public, anon, authenticated;
grant execute on function dreampulse.refresh_role_claims(uuid[]) to service_role;

-- ---------------------------------------------------------------------------
-- Sign in with "company-code / username" (as in the New employee design).
-- Service role only: the login server action resolves the email, then signs in normally.
-- ---------------------------------------------------------------------------
create or replace function dreampulse.resolve_login(p_company_slug text, p_username text)
returns text language sql stable security definer set search_path = '' as $$
  select u.email from dreampulse.memberships m
  join dreampulse.companies c on c.id = m.company_id
  join auth.users u on u.id = m.user_id
  where c.slug = lower(trim(p_company_slug)) and m.username = lower(trim(p_username)) and m.status = 'active'
  limit 1;
$$;
revoke all on function dreampulse.resolve_login(text, text) from public, anon, authenticated;
grant execute on function dreampulse.resolve_login(text, text) to service_role;

create or replace function dreampulse.username_available(p_company uuid, p_username text)
returns boolean language sql stable security definer set search_path = '' as $$
  select dreampulse_private.is_admin(p_company)
     and not exists (select 1 from dreampulse.memberships where company_id = p_company and username = lower(trim(p_username)));
$$;

create or replace function dreampulse.company_slug_available(p_slug text)
returns boolean language sql stable security definer set search_path = '' as $$
  select dreampulse_private.is_super_admin()
     and not exists (select 1 from dreampulse.companies where slug = lower(trim(p_slug)));
$$;

create or replace function dreampulse.clear_password_flag()
returns void language sql security definer set search_path = '' as $$
  update dreampulse.profiles set must_change_password = false where id = auth.uid();
$$;

-- ---------------------------------------------------------------------------
-- Rate limiting (fixed window), used for login and public forms. Service role only.
-- ---------------------------------------------------------------------------
create table dreampulse.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (key, window_start)
);
alter table dreampulse.rate_limits enable row level security;
alter table dreampulse.rate_limits force row level security;
revoke all on dreampulse.rate_limits from anon, authenticated;

create or replace function dreampulse.rate_limit_hit(p_key text, p_limit int, p_window_seconds int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_start timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits int;
begin
  insert into dreampulse.rate_limits (key, window_start, hits) values (p_key, v_start, 1)
  on conflict (key, window_start) do update set hits = dreampulse.rate_limits.hits + 1
  returning hits into v_hits;
  delete from dreampulse.rate_limits where window_start < now() - interval '1 day';
  return jsonb_build_object('allowed', v_hits <= p_limit, 'hits', v_hits,
                            'retry_after', extract(epoch from (v_start + make_interval(secs => p_window_seconds)) - now())::int);
end $$;
revoke all on function dreampulse.rate_limit_hit(text, int, int) from public, anon, authenticated;
grant execute on function dreampulse.rate_limit_hit(text, int, int) to service_role;

-- ---------------------------------------------------------------------------
-- Health history (written by the health cron, read on /platform/health).
-- ---------------------------------------------------------------------------
create table dreampulse.health_checks (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  component text not null check (component in ('api', 'database', 'auth', 'storage', 'realtime', 'jobs', 'desktop_ingest')),
  status text not null check (status in ('healthy', 'degraded', 'down')),
  latency_ms integer,
  detail text,
  seed_batch_id uuid references dreampulse.seed_batches(id)
);
create index health_checks_component_at_idx on dreampulse.health_checks (component, at desc);
alter table dreampulse.health_checks enable row level security;
alter table dreampulse.health_checks force row level security;
grant select on dreampulse.health_checks to authenticated;
grant all on dreampulse.health_checks to service_role;
create policy health_checks_read on dreampulse.health_checks for select to authenticated
  using (dreampulse_private.is_super_admin());

-- ---------------------------------------------------------------------------
-- Platform metrics (super admin): monthly MRR, members and devices, derived from join dates.
-- ---------------------------------------------------------------------------
create or replace function dreampulse.platform_series(p_months int default 12)
returns table (month date, mrr_cents bigint, members int, devices int, companies int)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform dreampulse_private.require_super_admin();
  return query
  with months as (
    select (date_trunc('month', now()) - make_interval(months => g))::date as m
    from generate_series(0, greatest(1, least(p_months, 36)) - 1) g
  )
  select mo.m,
    coalesce((select sum(pl.price_per_seat_cents)::bigint from dreampulse.memberships mm
      join dreampulse.companies c on c.id = mm.company_id join dreampulse.plans pl on pl.id = c.plan_id
      where mm.joined_at < (mo.m + interval '1 month')
        and (mm.deactivated_at is null or mm.deactivated_at >= mo.m + interval '1 month')
        and c.status <> 'archived'), 0),
    (select count(*)::int from dreampulse.memberships mm
      where mm.joined_at < (mo.m + interval '1 month')
        and (mm.deactivated_at is null or mm.deactivated_at >= mo.m + interval '1 month')),
    (select count(*)::int from dreampulse.devices d
      where d.enrolled_at < (mo.m + interval '1 month') and (d.revoked_at is null or d.revoked_at >= mo.m + interval '1 month')),
    (select count(*)::int from dreampulse.companies c where c.created_at < (mo.m + interval '1 month') and c.status <> 'archived')
  from months mo order by mo.m;
end $$;

create or replace function dreampulse.platform_storage()
returns table (company_id uuid, bytes bigint, objects int)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform dreampulse_private.require_super_admin();
  return query
  select ((storage.foldername(o.name))[1])::uuid, coalesce(sum((o.metadata->>'size')::bigint), 0)::bigint, count(*)::int
  from storage.objects o
  where o.bucket_id = 'captures' and (storage.foldername(o.name))[1] ~ '^[0-9a-f-]{36}$'
  group by 1;
end $$;

-- Super admins read tenant metadata through functions; they may also need a person's name for
-- provisioning and access reviews.
create or replace function dreampulse.platform_admins_list()
returns table (company_id uuid, company_name text, user_id uuid, full_name text, email text, is_owner boolean,
               mfa boolean, last_sign_in_at timestamptz, joined_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform dreampulse_private.require_super_admin();
  return query
  select c.id, c.name, m.user_id, p.full_name, u.email::text, m.is_owner,
    exists (select 1 from auth.mfa_factors f where f.user_id = m.user_id and f.status = 'verified'),
    u.last_sign_in_at, m.joined_at
  from dreampulse.memberships m
  join dreampulse.companies c on c.id = m.company_id
  join dreampulse.profiles p on p.id = m.user_id
  join auth.users u on u.id = m.user_id
  where m.role = 'admin' and m.status = 'active'
  order by c.name, p.full_name;
end $$;

grant execute on function dreampulse.platform_series(int), dreampulse.platform_storage(), dreampulse.platform_admins_list(),
  dreampulse.username_available(uuid, text), dreampulse.company_slug_available(text), dreampulse.clear_password_flag()
to authenticated;

-- Recompute attendance for a whole company and date range (seeding, backfills). Service role only.
create or replace function dreampulse.recompute_company_range(p_company uuid, p_from date, p_to date)
returns int language plpgsql security definer set search_path = '' as $$
declare r record; d date; n int := 0;
begin
  for r in select user_id from dreampulse.memberships where company_id = p_company loop
    for d in select generate_series(p_from, p_to, interval '1 day')::date loop
      perform dreampulse_private.recompute_day(p_company, r.user_id, d);
      n := n + 1;
    end loop;
  end loop;
  return n;
end $$;
revoke all on function dreampulse.recompute_company_range(uuid, date, date) from public, anon, authenticated;
grant execute on function dreampulse.recompute_company_range(uuid, date, date) to service_role;

notify pgrst, 'reload schema';
