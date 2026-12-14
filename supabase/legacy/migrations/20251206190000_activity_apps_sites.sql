-- Foreground app / site activity while clocked in (privacy-gated by policy).

create table if not exists dreampulse.activity_buckets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references dreampulse.organizations(id) on delete cascade,
  membership_id uuid not null references dreampulse.organization_memberships(id) on delete cascade,
  device_id uuid references dreampulse.devices(id) on delete set null,
  kind text not null check (kind in ('app', 'site')),
  label text not null,
  bundle_or_host text,
  seconds integer not null default 0 check (seconds >= 0),
  day date not null default (timezone('utc', now()))::date,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (organization_id, membership_id, day, kind, label)
);

create index if not exists dp_activity_buckets_org_day
  on dreampulse.activity_buckets (organization_id, day desc);

create index if not exists dp_activity_buckets_member_day
  on dreampulse.activity_buckets (membership_id, day desc);

alter table dreampulse.activity_buckets enable row level security;

drop policy if exists dp_activity_buckets_select on dreampulse.activity_buckets;
create policy dp_activity_buckets_select on dreampulse.activity_buckets
  for select to authenticated
  using (
    organization_id in (
      select organization_id from dreampulse.organization_memberships
      where user_id = auth.uid() and is_active = true
    )
  );

drop policy if exists dp_activity_buckets_insert on dreampulse.activity_buckets;
create policy dp_activity_buckets_insert on dreampulse.activity_buckets
  for insert to authenticated
  with check (
    membership_id in (
      select id from dreampulse.organization_memberships
      where user_id = auth.uid() and is_active = true
    )
  );

drop policy if exists dp_activity_buckets_update on dreampulse.activity_buckets;
create policy dp_activity_buckets_update on dreampulse.activity_buckets
  for update to authenticated
  using (
    membership_id in (
      select id from dreampulse.organization_memberships
      where user_id = auth.uid() and is_active = true
    )
  );

grant select, insert, update, delete on dreampulse.activity_buckets to authenticated, service_role;

-- Policy flags for apps/sites tracking (defaults off until published policy enables).
alter table dreampulse.policy_versions
  add column if not exists track_applications boolean not null default false;
alter table dreampulse.policy_versions
  add column if not exists track_websites boolean not null default false;

comment on table dreampulse.activity_buckets is
  'Aggregated seconds per app or site host per member per UTC day while clocked in.';
