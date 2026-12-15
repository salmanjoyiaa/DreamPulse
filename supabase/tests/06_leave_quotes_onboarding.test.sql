begin;
create extension if not exists pgtap with schema extensions;
\ir _fixtures.psql
select plan(20);

-- Policy: 14 days' notice, at most 5 days per request.
update dreampulse.leave_types set notice_days = 14, max_days_per_request = 5 where id = 'a6000000-0000-0000-0000-000000000000';
create temp table d as select
  (date_trunc('week', current_date + 35)::date) as far_mon,      -- a Monday 5+ weeks out
  (date_trunc('week', current_date + 7)::date + 1) as soon_tue,   -- a Tuesday next week (inside notice)
  (date_trunc('week', current_date + 56)::date) as later_mon;
grant select on d to authenticated;
insert into dreampulse.quote_requests (id, full_name, email, phone, country, company, employees)
values ('c1000000-0000-0000-0000-000000000000', 'Test Buyer', 'buyer@test.dev', '+14155550100', 'US', 'Buyer Co', 40);

-- ---------------------------------------------------------------- leave policy
select tests.login('aaaaaaaa-0000-0000-0000-000000000002'); -- employee
select lives_ok($$select dreampulse.request_leave('a0000000-0000-0000-0000-000000000000', 'a6000000-0000-0000-0000-000000000000', (select far_mon from d), (select far_mon + 1 from d))$$,
  'a request inside the policy goes through');
select is((dreampulse.leave_preview('a0000000-0000-0000-0000-000000000000', 'a6000000-0000-0000-0000-000000000000', (select soon_tue from d), (select soon_tue from d)) -> 'flags') ? 'short_notice', true,
  'preview flags short notice');
select throws_ok($$select dreampulse.request_leave('a0000000-0000-0000-0000-000000000000', 'a6000000-0000-0000-0000-000000000000', (select soon_tue from d), (select soon_tue from d))$$,
  'P0001', null, 'short notice is refused without the emergency path');
select throws_ok($$select dreampulse.request_leave('a0000000-0000-0000-0000-000000000000', 'a6000000-0000-0000-0000-000000000000', (select soon_tue from d), (select soon_tue from d), false, 'sick', true)$$,
  'P0001', 'Explain the emergency in at least 15 characters.', 'an emergency needs a real reason');
select lives_ok($$select dreampulse.request_leave('a0000000-0000-0000-0000-000000000000', 'a6000000-0000-0000-0000-000000000000', (select soon_tue from d), (select soon_tue from d), false, 'Family medical emergency today', true)$$,
  'an emergency with a reason goes through');
select ok((select is_emergency and 'short_notice' = any(policy_flags) from dreampulse.leave_requests where starts_on = (select soon_tue from d)),
  'the request records the emergency and which rule it bent');
select throws_ok($$select dreampulse.request_leave('a0000000-0000-0000-0000-000000000000', 'a6000000-0000-0000-0000-000000000000', (select later_mon from d), (select later_mon + 13 from d))$$,
  'P0001', null, 'requests longer than the maximum are refused');
select throws_ok($$select dreampulse.request_leave('a0000000-0000-0000-0000-000000000000', 'a6000000-0000-0000-0000-000000000000', (select far_mon from d), (select far_mon from d))$$,
  'P0001', 'You already have leave on some of these dates.', 'overlapping leave is refused');
select throws_ok($$select dreampulse.review_leave((select id from dreampulse.leave_requests where starts_on = (select far_mon from d)), true)$$,
  'P0001', null, 'employees cannot approve leave');

-- ---------------------------------------------------------------- paid / unpaid decisions
select tests.login('aaaaaaaa-0000-0000-0000-000000000001'); -- admin
select is((dreampulse.review_leave((select id from dreampulse.leave_requests where starts_on = (select soon_tue from d)), true, null, false)).paid, false, 'admin approves as unpaid');
select is((select coalesce(sum(used_days), 0)::numeric from dreampulse.leave_balances where user_id = 'aaaaaaaa-0000-0000-0000-000000000002'), 0::numeric,
  'unpaid leave does not use the paid balance');
select is((dreampulse.review_leave((select id from dreampulse.leave_requests where starts_on = (select far_mon from d)), true, 'Enjoy', true)).paid, true, 'admin approves as paid');
select is((select sum(used_days)::numeric from dreampulse.leave_balances where user_id = 'aaaaaaaa-0000-0000-0000-000000000002'), 2::numeric,
  'paid leave uses the balance');

-- ---------------------------------------------------------------- quotation requests
select is((select count(*)::int from dreampulse.quote_requests), 0, 'company admins cannot read quotation requests');
select throws_ok($$select dreampulse.update_quote_request('c1000000-0000-0000-0000-000000000000', 'won')$$, 'P0001', null, 'company admins cannot update quotations');
select tests.login('99999999-0000-0000-0000-000000000001');
select is((select count(*)::int from dreampulse.quote_requests where id = 'c1000000-0000-0000-0000-000000000000'), 1, 'super admins read quotation requests');
select is((dreampulse.update_quote_request('c1000000-0000-0000-0000-000000000000', 'quoted', 'called', 185000)).quoted_price_cents, 185000, 'super admin records a quote');

-- ---------------------------------------------------------------- onboarding
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
select throws_ok($$select dreampulse.complete_onboarding('Emp Two', '0300123')$$, 'P0001', null, 'phone must be in international format');
select throws_ok($$select dreampulse.complete_onboarding('Emp Two', '+923001234567', 'aaaaaaaa-0000-0000-0000-000000000001/aaaaaaaa-0000-0000-0000-000000000009.webp')$$,
  'P0001', null, 'nobody can claim another person''s photo');
select ok((dreampulse.complete_onboarding('Emp Two', '+923001234567')).onboarded_at is not null, 'onboarding completes once');

select * from finish();
rollback;
