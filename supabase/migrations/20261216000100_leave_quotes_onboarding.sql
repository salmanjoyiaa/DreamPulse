-- Leave policy checks with an emergency path, paid/unpaid decisions, quotation requests from the
-- website, and one-time profile onboarding (phone, photo).

-- ===========================================================================
-- Leave policy
-- ===========================================================================
alter table dreampulse.leave_types
  add column if not exists allow_emergency boolean not null default true,
  add column if not exists max_days_per_request numeric(5, 1) check (max_days_per_request is null or max_days_per_request > 0);

alter table dreampulse.leave_requests
  add column if not exists is_emergency boolean not null default false,
  add column if not exists policy_flags text[] not null default '{}',
  add column if not exists paid boolean;

-- What a request would look like against the policy, without creating it. Used by the calendar.
create or replace function dreampulse.leave_preview(p_company uuid, p_leave_type uuid, p_starts_on date, p_ends_on date,
                                                    p_half_day boolean default false)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_type dreampulse.leave_types;
  v_days numeric;
  v_entitled numeric;
  v_used numeric;
  v_pending numeric;
  v_today date;
  v_flags text[] := '{}';
  v_overlap boolean;
begin
  perform dreampulse_private.require_member(p_company);
  select * into v_type from dreampulse.leave_types where id = p_leave_type and company_id = p_company and is_active;
  if v_type.id is null then perform dreampulse_private.fail('invalid_type', 'Choose a leave type.'); end if;
  if p_ends_on < p_starts_on then perform dreampulse_private.fail('invalid_range', 'The end date is before the start date.'); end if;
  v_today := dreampulse_private.local_date(p_company, now());
  v_days := case when p_half_day then 0.5 else dreampulse_private.business_days(p_company, p_starts_on, p_ends_on) end;

  select coalesce(b.entitled_days, v_type.annual_days), coalesce(b.used_days, 0)
    into v_entitled, v_used
  from (select 1) x
  left join dreampulse.leave_balances b
    on b.user_id = auth.uid() and b.leave_type_id = v_type.id and b.year = extract(year from p_starts_on)::int;
  select coalesce(sum(days), 0) into v_pending from dreampulse.leave_requests
  where user_id = auth.uid() and leave_type_id = v_type.id and status = 'pending'
    and extract(year from starts_on) = extract(year from p_starts_on);

  v_overlap := exists (
    select 1 from dreampulse.leave_requests
    where user_id = auth.uid() and status in ('pending', 'approved') and starts_on <= p_ends_on and ends_on >= p_starts_on
  );

  if p_starts_on < v_today then v_flags := array_append(v_flags, 'past_dates'); end if;
  if (p_starts_on - v_today) < v_type.notice_days then v_flags := array_append(v_flags, 'short_notice'); end if;
  if v_type.paid and v_type.annual_days > 0 and v_days > (v_entitled - v_used - v_pending) then v_flags := array_append(v_flags, 'over_balance'); end if;
  if v_type.max_days_per_request is not null and v_days > v_type.max_days_per_request then v_flags := array_append(v_flags, 'too_long'); end if;

  return jsonb_build_object(
    'days', v_days,
    'entitled', v_entitled,
    'used', v_used,
    'pending', v_pending,
    'remaining_after', v_entitled - v_used - v_pending - v_days,
    'notice_days', v_type.notice_days,
    'earliest_regular', v_today + v_type.notice_days,
    'paid', v_type.paid,
    'allow_emergency', v_type.allow_emergency,
    'overlap', v_overlap,
    'flags', to_jsonb(v_flags)
  );
end $$;
revoke all on function dreampulse.leave_preview(uuid, uuid, date, date, boolean) from public, anon;
grant execute on function dreampulse.leave_preview(uuid, uuid, date, date, boolean) to authenticated;

-- Requests inside the policy go through as normal. Outside it (short notice, over balance, too long,
-- past dates) they are refused unless marked as an emergency with a real reason; the flags travel with
-- the request so the admin sees exactly which rule was bent.
drop function if exists dreampulse.request_leave(uuid, uuid, date, date, boolean, text);
create or replace function dreampulse.request_leave(p_company uuid, p_leave_type uuid, p_starts_on date, p_ends_on date,
                                                    p_half_day boolean default false, p_reason text default '',
                                                    p_emergency boolean default false)
returns dreampulse.leave_requests language plpgsql security definer set search_path = '' as $$
declare
  v dreampulse.leave_requests;
  v_type dreampulse.leave_types;
  v_preview jsonb;
  v_flags text[];
  v_reason text := trim(coalesce(p_reason, ''));
  v_today date;
begin
  perform dreampulse_private.require_member(p_company);
  select * into v_type from dreampulse.leave_types where id = p_leave_type and company_id = p_company and is_active;
  if v_type.id is null then perform dreampulse_private.fail('invalid_type', 'Choose a leave type.'); end if;
  if p_half_day and p_starts_on <> p_ends_on then perform dreampulse_private.fail('invalid_range', 'A half day is a single date.'); end if;
  v_today := dreampulse_private.local_date(p_company, now());
  if p_starts_on < v_today - 30 then perform dreampulse_private.fail('invalid_range', 'Leave can be recorded up to 30 days back.'); end if;
  if p_ends_on - p_starts_on > 90 then perform dreampulse_private.fail('invalid_range', 'Split leave longer than 90 days into several requests.'); end if;

  v_preview := dreampulse.leave_preview(p_company, p_leave_type, p_starts_on, p_ends_on, p_half_day);
  if (v_preview ->> 'overlap')::boolean then perform dreampulse_private.fail('overlap', 'You already have leave on some of these dates.'); end if;
  if (v_preview ->> 'days')::numeric <= 0 then perform dreampulse_private.fail('no_working_days', 'Those dates have no working days.'); end if;
  select coalesce(array_agg(f), '{}') into v_flags from jsonb_array_elements_text(v_preview -> 'flags') f;

  if cardinality(v_flags) > 0 then
    if not p_emergency then
      perform dreampulse_private.fail(v_flags[1], case v_flags[1]
        when 'short_notice' then format('%s needs %s days'' notice. Mark it as an emergency if it cannot wait.', v_type.name, v_type.notice_days)
        when 'over_balance' then 'This is more than your remaining balance. Mark it as an emergency to ask anyway.'
        when 'too_long' then format('%s allows at most %s days per request.', v_type.name, v_type.max_days_per_request)
        else 'These dates are in the past. Mark it as an emergency to record them.' end);
    end if;
    if not v_type.allow_emergency then
      perform dreampulse_private.fail('emergency_not_allowed', format('%s cannot be requested as an emergency. Choose another type.', v_type.name));
    end if;
    if length(v_reason) < 15 then
      perform dreampulse_private.fail('reason_required', 'Explain the emergency in at least 15 characters.');
    end if;
  end if;

  insert into dreampulse.leave_requests (company_id, user_id, leave_type_id, starts_on, ends_on, half_day, days, reason, is_emergency, policy_flags)
  values (p_company, auth.uid(), p_leave_type, p_starts_on, p_ends_on, p_half_day, (v_preview ->> 'days')::numeric, v_reason,
          p_emergency, v_flags)
  returning * into v;
  perform dreampulse_private.audit(p_company, case when p_emergency then 'leave.request_emergency' else 'leave.request' end,
                                   'leave_request', v.id::text, auth.uid(), null,
                                   jsonb_build_object('days', v.days, 'type', v_type.name, 'flags', to_jsonb(v_flags)));
  return v;
end $$;
revoke all on function dreampulse.request_leave(uuid, uuid, date, date, boolean, text, boolean) from public, anon;
grant execute on function dreampulse.request_leave(uuid, uuid, date, date, boolean, text, boolean) to authenticated;

-- Approve as paid or unpaid. Unpaid approvals do not use the paid balance.
drop function if exists dreampulse.review_leave(uuid, boolean, text);
create or replace function dreampulse.review_leave(p_id uuid, p_approve boolean, p_note text default null, p_paid boolean default null)
returns dreampulse.leave_requests language plpgsql security definer set search_path = '' as $$
declare
  v dreampulse.leave_requests;
  v_type dreampulse.leave_types;
  v_paid boolean;
begin
  select * into v from dreampulse.leave_requests where id = p_id for update;
  if v.id is null then perform dreampulse_private.fail('not_found', 'Request not found.'); end if;
  perform dreampulse_private.require_admin(v.company_id);
  if v.status <> 'pending' then perform dreampulse_private.fail('invalid_state', 'This request was already handled.'); end if;
  if v.user_id = auth.uid() then perform dreampulse_private.fail('self_review', 'Ask another admin to review your own request.'); end if;
  if not p_approve and length(trim(coalesce(p_note, ''))) < 3 then
    perform dreampulse_private.fail('reason_required', 'Tell the employee why the request is declined.');
  end if;
  select * into v_type from dreampulse.leave_types where id = v.leave_type_id;
  v_paid := case when p_approve then coalesce(p_paid, v_type.paid) else null end;

  update dreampulse.leave_requests set status = case when p_approve then 'approved' else 'declined' end,
    reviewer_id = auth.uid(), reviewed_at = now(), review_note = nullif(trim(coalesce(p_note, '')), ''), paid = v_paid
  where id = p_id returning * into v;

  if p_approve then
    if v_paid and v_type.paid then
      insert into dreampulse.leave_balances (company_id, user_id, leave_type_id, year, entitled_days, used_days)
      values (v.company_id, v.user_id, v.leave_type_id, extract(year from v.starts_on)::int, v_type.annual_days, v.days)
      on conflict (user_id, leave_type_id, year) do update set used_days = dreampulse.leave_balances.used_days + excluded.used_days;
    end if;
    perform dreampulse_private.recompute_day(v.company_id, v.user_id, d::date)
    from generate_series(v.starts_on, least(v.ends_on, current_date), interval '1 day') d;
  end if;
  perform dreampulse_private.audit(v.company_id, case when p_approve then 'leave.approve' else 'leave.decline' end,
                                   'leave_request', v.id::text, v.user_id, p_note,
                                   jsonb_build_object('days', v.days, 'paid', v_paid, 'emergency', v.is_emergency));
  return v;
end $$;
revoke all on function dreampulse.review_leave(uuid, boolean, text, boolean) from public, anon;
grant execute on function dreampulse.review_leave(uuid, boolean, text, boolean) to authenticated;

-- ===========================================================================
-- Quotation requests from the pricing page
-- ===========================================================================
create table if not exists dreampulse.quote_requests (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(trim(full_name)) between 2 and 120),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text not null check (phone ~ '^\+[1-9][0-9]{6,14}$'),
  country text not null check (country ~ '^[A-Z]{2}$'),
  company text not null check (length(trim(company)) between 2 and 160),
  job_title text,
  employees integer not null check (employees between 1 and 100000),
  plan text check (plan in ('basic', 'pro', 'enterprise')),
  billing text check (billing in ('monthly', 'annual')),
  start_by text,
  message text check (message is null or length(message) <= 2000),
  status text not null default 'new' check (status in ('new', 'contacted', 'quoted', 'won', 'lost', 'spam')),
  internal_notes text check (internal_notes is null or length(internal_notes) <= 4000),
  quoted_price_cents integer check (quoted_price_cents is null or quoted_price_cents >= 0),
  company_id uuid references dreampulse.companies(id) on delete set null,
  handled_by uuid references auth.users(id) on delete set null,
  handled_at timestamptz,
  ip_hash text,
  created_at timestamptz not null default now()
);
create index if not exists quote_requests_status_idx on dreampulse.quote_requests (status, created_at desc);
alter table dreampulse.quote_requests enable row level security;
alter table dreampulse.quote_requests force row level security;
drop policy if exists quote_requests_super on dreampulse.quote_requests;
create policy quote_requests_super on dreampulse.quote_requests for select to authenticated using (dreampulse_private.is_super_admin());
grant select on dreampulse.quote_requests to authenticated;
-- Website submissions are inserted by the server with the service role.
grant all on dreampulse.quote_requests to service_role;

create or replace function dreampulse.update_quote_request(p_id uuid, p_status text, p_notes text default null,
                                                           p_price_cents integer default null, p_company uuid default null)
returns dreampulse.quote_requests language plpgsql security definer set search_path = '' as $$
declare v dreampulse.quote_requests;
begin
  perform dreampulse_private.require_super_admin();
  if p_status not in ('new', 'contacted', 'quoted', 'won', 'lost', 'spam') then
    perform dreampulse_private.fail('invalid_status', 'Unknown status.');
  end if;
  update dreampulse.quote_requests set status = p_status,
    internal_notes = coalesce(nullif(trim(coalesce(p_notes, '')), ''), internal_notes),
    quoted_price_cents = coalesce(p_price_cents, quoted_price_cents),
    company_id = coalesce(p_company, company_id),
    handled_by = auth.uid(), handled_at = now()
  where id = p_id returning * into v;
  if v.id is null then perform dreampulse_private.fail('not_found', 'Request not found.'); end if;
  perform dreampulse_private.audit(p_company, 'quote.update', 'quote_request', v.id::text, null, null,
                                   jsonb_build_object('status', p_status, 'company', v.company));
  return v;
end $$;
revoke all on function dreampulse.update_quote_request(uuid, text, text, integer, uuid) from public, anon;
grant execute on function dreampulse.update_quote_request(uuid, text, text, integer, uuid) to authenticated;

-- ===========================================================================
-- Onboarding: phone and photo, once
-- ===========================================================================
alter table dreampulse.profiles
  add column if not exists phone text check (phone is null or phone ~ '^\+[1-9][0-9]{6,14}$'),
  add column if not exists avatar_path text check (avatar_path is null or avatar_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(webp|jpg)$'),
  add column if not exists onboarded_at timestamptz;

-- Everyone who already exists is considered onboarded; new accounts are asked once.
update dreampulse.profiles set onboarded_at = coalesce(onboarded_at, created_at) where onboarded_at is null;

create or replace function dreampulse.complete_onboarding(p_full_name text, p_phone text, p_avatar_path text default null)
returns dreampulse.profiles language plpgsql security definer set search_path = '' as $$
declare v dreampulse.profiles;
begin
  if auth.uid() is null then perform dreampulse_private.fail('forbidden', 'Sign in again.'); end if;
  if length(trim(coalesce(p_full_name, ''))) < 2 then perform dreampulse_private.fail('invalid_name', 'Enter your full name.'); end if;
  if p_phone is not null and p_phone !~ '^\+[1-9][0-9]{6,14}$' then
    perform dreampulse_private.fail('invalid_phone', 'Enter the number with its country code.');
  end if;
  if p_avatar_path is not null and split_part(p_avatar_path, '/', 1) <> auth.uid()::text then
    perform dreampulse_private.fail('invalid_avatar', 'Upload your own photo.');
  end if;
  update dreampulse.profiles set full_name = trim(p_full_name), phone = p_phone,
    avatar_path = coalesce(p_avatar_path, avatar_path), onboarded_at = coalesce(onboarded_at, now()), updated_at = now()
  where id = auth.uid() returning * into v;
  return v;
end $$;
revoke all on function dreampulse.complete_onboarding(text, text, text) from public, anon;
grant execute on function dreampulse.complete_onboarding(text, text, text) to authenticated;

-- New accounts start not onboarded (existing rows were backfilled above).
alter table dreampulse.profiles alter column onboarded_at set default null;

-- Private avatars bucket: write only your own folder; read if you share a company (or are platform staff).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 524288, array['image/webp', 'image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 524288, allowed_mime_types = array['image/webp', 'image/jpeg'];

drop policy if exists avatars_insert_own on storage.objects;
create policy avatars_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists avatars_update_own on storage.objects;
create policy avatars_update_own on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists avatars_delete_own on storage.objects;
create policy avatars_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists avatars_read_colleagues on storage.objects;
create policy avatars_read_colleagues on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars' and (
      (storage.foldername(name))[1] = auth.uid()::text
      or dreampulse_private.is_super_admin()
      or exists (
        select 1 from dreampulse.memberships mine
        join dreampulse.memberships theirs on theirs.company_id = mine.company_id
        where mine.user_id = auth.uid() and mine.status = 'active'
          and theirs.user_id::text = (storage.foldername(name))[1]
      )
    )
  );

notify pgrst, 'reload schema';
