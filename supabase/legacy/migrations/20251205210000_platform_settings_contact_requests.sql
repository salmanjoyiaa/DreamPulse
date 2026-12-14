-- Platform settings + public contact/pricing requests (service-role writes only)

create table if not exists dreampulse.platform_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

alter table dreampulse.platform_settings enable row level security;

create table if not exists dreampulse.contact_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  status text not null default 'new'
    check (status in ('new', 'read', 'replied', 'spam', 'archived')),
  full_name text not null,
  email text not null,
  company text,
  phone text,
  team_size text,
  plan_interest text,
  message text not null,
  source text not null default 'pricing',
  page_path text,
  user_agent text,
  ip_hash text,
  honeypot_hit boolean not null default false,
  notified_at timestamptz,
  notes text
);

create index if not exists contact_requests_created_at_idx
  on dreampulse.contact_requests (created_at desc);

create index if not exists contact_requests_status_idx
  on dreampulse.contact_requests (status);

alter table dreampulse.contact_requests enable row level security;

-- Platform admins can read their own row (fixes client isPlatformAdmin checks)
drop policy if exists platform_admins_self_select on dreampulse.platform_admins;
create policy platform_admins_self_select
  on dreampulse.platform_admins
  for select
  to authenticated
  using (user_id = auth.uid() or dreampulse.is_platform_admin());

drop policy if exists platform_settings_admin_select on dreampulse.platform_settings;
create policy platform_settings_admin_select
  on dreampulse.platform_settings
  for select
  to authenticated
  using (dreampulse.is_platform_admin());

drop policy if exists platform_settings_admin_write on dreampulse.platform_settings;
create policy platform_settings_admin_write
  on dreampulse.platform_settings
  for all
  to authenticated
  using (dreampulse.is_platform_admin())
  with check (dreampulse.is_platform_admin());

drop policy if exists contact_requests_admin_select on dreampulse.contact_requests;
create policy contact_requests_admin_select
  on dreampulse.contact_requests
  for select
  to authenticated
  using (dreampulse.is_platform_admin());

drop policy if exists contact_requests_admin_update on dreampulse.contact_requests;
create policy contact_requests_admin_update
  on dreampulse.contact_requests
  for update
  to authenticated
  using (dreampulse.is_platform_admin())
  with check (dreampulse.is_platform_admin());

insert into dreampulse.platform_settings (key, value)
values ('contact_notify_email', '{"email":""}'::jsonb)
on conflict (key) do nothing;

grant select, insert, update, delete on dreampulse.platform_settings to service_role;
grant select, insert, update, delete on dreampulse.contact_requests to service_role;
grant select on dreampulse.platform_settings to authenticated;
grant select, update on dreampulse.contact_requests to authenticated;
