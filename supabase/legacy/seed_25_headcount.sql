-- =============================================================================
-- DreamPulse seed: 25 headcount (superadmin / admin / manager / employee)
-- Run AFTER full_bootstrap.sql in Supabase SQL Editor.
-- Creates auth.users + identities + dreampulse profiles/memberships/live status.
-- Default password for ALL demo users: DreamPulse!2026
-- =============================================================================

create extension if not exists pgcrypto;

do $$
declare
  v_org uuid := '11111111-1111-1111-1111-111111111111';
  v_instance uuid := '00000000-0000-0000-0000-000000000000';
  r record;
  v_user_id uuid;
  v_membership_id uuid;
  v_pw text := crypt('DreamPulse!2026', gen_salt('bf'));
begin
  if not exists (select 1 from dreampulse.organizations where id = v_org) then
    raise exception 'Run full_bootstrap.sql first (org missing)';
  end if;

  for r in
    select * from (values
      -- superadmin / owners / admins / managers / employees (25)
      ('aisha.khan@dreamstays.demo', 'Aisha Khan', 'superadmin'::dreampulse.org_role, 'Front desk', 'Owner · Superadmin'),
      ('omar.hassan@dreamstays.demo', 'Omar Hassan', 'admin'::dreampulse.org_role, 'Finance & ops', 'Org Admin'),
      ('sara.malik@dreamstays.demo', 'Sara Malik', 'admin'::dreampulse.org_role, 'Guest support', 'Ops Admin'),
      ('noah.bennett@dreamstays.demo', 'Noah Bennett', 'manager'::dreampulse.org_role, 'Front desk', 'Front desk Manager'),
      ('mia.chen@dreamstays.demo', 'Mia Chen', 'manager'::dreampulse.org_role, 'Guest support', 'Support Manager'),
      ('amara.okafor@dreamstays.demo', 'Amara Okafor', 'employee'::dreampulse.org_role, 'Front desk', 'Concierge'),
      ('daniel.reyes@dreamstays.demo', 'Daniel Reyes', 'employee'::dreampulse.org_role, 'Guest support', 'Messaging Specialist'),
      ('priya.nair@dreamstays.demo', 'Priya Nair', 'employee'::dreampulse.org_role, 'Finance & ops', 'Owner Reporting'),
      ('lucas.meyer@dreamstays.demo', 'Lucas Meyer', 'employee'::dreampulse.org_role, 'Guest support', 'Night Support'),
      ('hana.sato@dreamstays.demo', 'Hana Sato', 'employee'::dreampulse.org_role, 'Onboarding', 'Onboarding Specialist'),
      ('elena.volkova@dreamstays.demo', 'Elena Volkova', 'employee'::dreampulse.org_role, 'Housekeeping ops', 'Ops Coordinator'),
      ('james.okoro@dreamstays.demo', 'James Okoro', 'employee'::dreampulse.org_role, 'Front desk', 'Check-in Agent'),
      ('sofia.alvarez@dreamstays.demo', 'Sofia Alvarez', 'employee'::dreampulse.org_role, 'Guest support', 'Chat Agent'),
      ('wei.zhang@dreamstays.demo', 'Wei Zhang', 'employee'::dreampulse.org_role, 'Finance & ops', 'Billing Analyst'),
      ('fatima.rahman@dreamstays.demo', 'Fatima Rahman', 'employee'::dreampulse.org_role, 'Onboarding', 'Property Onboarding'),
      ('marcus.lee@dreamstays.demo', 'Marcus Lee', 'employee'::dreampulse.org_role, 'Front desk', 'Lobby Host'),
      ('nina.petrov@dreamstays.demo', 'Nina Petrov', 'employee'::dreampulse.org_role, 'Guest support', 'Escalations'),
      ('carlos.mendez@dreamstays.demo', 'Carlos Mendez', 'manager'::dreampulse.org_role, 'Housekeeping ops', 'HK Manager'),
      ('yasmin.farooq@dreamstays.demo', 'Yasmin Farooq', 'employee'::dreampulse.org_role, 'Finance & ops', 'Payroll Liaison'),
      ('ethan.brooks@dreamstays.demo', 'Ethan Brooks', 'employee'::dreampulse.org_role, 'Guest support', 'Channel Sync'),
      ('lara.novak@dreamstays.demo', 'Lara Novak', 'employee'::dreampulse.org_role, 'Onboarding', 'Listing QA'),
      ('kevin.nguyen@dreamstays.demo', 'Kevin Nguyen', 'employee'::dreampulse.org_role, 'Front desk', 'Late Check-in'),
      ('isabella.rossi@dreamstays.demo', 'Isabella Rossi', 'employee'::dreampulse.org_role, 'Housekeeping ops', 'Turnover Desk'),
      ('david.kim@dreamstays.demo', 'David Kim', 'employee'::dreampulse.org_role, 'Guest support', 'VIP Desk'),
      ('zara.ahmed@dreamstays.demo', 'Zara Ahmed', 'employee'::dreampulse.org_role, 'Finance & ops', 'Audit Support')
    ) as t(email, full_name, role, department, title)
  loop
    select id into v_user_id from auth.users where email = r.email;
    if v_user_id is null then
      v_user_id := gen_random_uuid();
      insert into auth.users (
        instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, email_change, email_change_token_new, recovery_token
      ) values (
        v_instance, v_user_id, 'authenticated', 'authenticated', r.email, v_pw, now(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('full_name', r.full_name),
        now(), now(), '', '', '', ''
      );

      insert into auth.identities (
        id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
      ) values (
        v_user_id, v_user_id,
        jsonb_build_object('sub', v_user_id::text, 'email', r.email),
        'email', r.email, now(), now(), now()
      );
    end if;

    v_membership_id := dreampulse.seed_member(v_user_id, r.full_name, r.role, r.department, r.title);

    -- seed varied live statuses for dashboard realism
    update dreampulse.member_live_status mls
    set
      status = (array['working','working','working','on_break','auto_break','offline','on_leave']::dreampulse.pulse_status[])[1 + (abs(hashtext(r.email)) % 7)],
      interaction_pct = 40 + (abs(hashtext(r.email)) % 60),
      last_pulse_at = now() - ((abs(hashtext(r.email)) % 12) || ' minutes')::interval,
      last_source = 'desktop_heartbeat',
      updated_at = now()
    where mls.membership_id = v_membership_id;

    insert into dreampulse.realtime_pulses (
      organization_id, membership_id, pulse_at, pulse_source, status, interaction_pct
    )
    select
      v_org,
      v_membership_id,
      now() - (g || ' hours')::interval,
      'desktop_heartbeat'::dreampulse.pulse_source,
      (case when g % 5 = 0 then 'on_break' else 'working' end)::dreampulse.pulse_status,
      50 + (g * 3)
    from generate_series(0, 8) g
    where not exists (
      select 1 from dreampulse.realtime_pulses p
      where p.membership_id = v_membership_id
        and p.pulse_at > now() - interval '10 hours'
      limit 1
    );
  end loop;
end $$;

-- Open approvals for managers/admins
insert into dreampulse.approvals (organization_id, membership_id, approval_type, status, detail)
select
  m.organization_id,
  m.id,
  'time_correction',
  'open',
  p.full_name || ' requests +18m correction for idle gap'
from dreampulse.organization_memberships m
join dreampulse.profiles p on p.id = m.user_id
where m.organization_id = '11111111-1111-1111-1111-111111111111'
  and m.role = 'employee'
limit 5
on conflict do nothing;

notify pgrst, 'reload schema';
