begin;
create extension if not exists pgtap with schema extensions;
\ir _fixtures.psql
select plan(22);
\set co '''a0000000-0000-0000-0000-000000000000'''
\set admin '''aaaaaaaa-0000-0000-0000-000000000001'''
\set emp1 '''aaaaaaaa-0000-0000-0000-000000000002'''
\set emp2 '''aaaaaaaa-0000-0000-0000-000000000003'''

-- ------------------------------------------------------------ consent before tracking
update dreampulse.memberships set monitoring_consent_at = null where user_id = :emp2;
select tests.login(:emp2);
select throws_like($$select dreampulse.clock_in('a0000000-0000-0000-0000-000000000000')$$, 'Finish setting up your account%',
  'no clock-in before the tracking notice is accepted');
select lives_ok($$select dreampulse.give_monitoring_consent('a0000000-0000-0000-0000-000000000000')$$, 'the employee accepts it once');
select isnt((select (m->>'monitoring_consent_at') from jsonb_array_elements(dreampulse.my_context()->'memberships') m), null,
  'the dashboard sees the consent');
select lives_ok($$select dreampulse.clock_in('a0000000-0000-0000-0000-000000000000')$$, 'and can clock in now');

-- ------------------------------------------------------------ screenshots switch
select tests.logout();
update dreampulse.companies set feature_overrides = '{"screenshots": false}' where id = :co;
select tests.login(:admin);
select throws_like($$select dreampulse.apply_policy('a0000000-0000-0000-0000-000000000000', '{"screenshots_enabled": true}')$$,
  'Screenshots are not included%', 'screenshots need the feature a super admin controls');
select lives_ok($$select dreampulse.apply_policy('a0000000-0000-0000-0000-000000000000', '{"screenshots_enabled": false}')$$,
  'turning them off always works');
select tests.logout();
update dreampulse.companies set feature_overrides = '{}' where id = :co;
select tests.login(:admin);
select is((dreampulse.apply_policy('a0000000-0000-0000-0000-000000000000', '{"screenshots_enabled": true, "capture_interval_minutes": 5}')).status,
  'active', 'turning them on applies at once');
select is((select count(*)::int from dreampulse.capture_policies where company_id = :co and status = 'active'), 1, 'one active version');
select throws_like($$select dreampulse.apply_policy('a0000000-0000-0000-0000-000000000000', '{"capture_interval_minutes": 3}')$$,
  'Choose one capture every%', 'only 5, 10 or 15 minutes');

-- ------------------------------------------------------------ payroll needs the feature (Pro has none)
select throws_like($$select dreampulse.set_pay_rate('a0000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000002', 'hourly', 20)$$,
  'This feature is not switched on%', 'payroll is off until a super admin switches it on');
select tests.logout();
update dreampulse.companies set feature_overrides = '{"payroll": true}' where id = :co;
select tests.login(:admin);
select lives_ok($$select dreampulse.set_payroll_settings('a0000000-0000-0000-0000-000000000000', '{"currency": "usd", "overtime_weekly_hours": 2}')$$,
  'admin sets payroll settings');
select lives_ok($$select dreampulse.set_pay_rate('a0000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000002', 'hourly', 20, current_date - 30)$$,
  'admin sets an hourly rate');
select lives_ok($$select dreampulse.set_pay_rate('a0000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000003', 'monthly', 3000, current_date - 30)$$,
  'and a monthly salary');
select throws_like($$select dreampulse.set_pay_rate('a0000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000001', 'hourly', 20)$$,
  'Pay rates are set for employees%', 'admins are not on payroll');

-- 3 hours worked in one week, overtime above 2 hours.
select tests.logout();
delete from dreampulse.attendance_days where company_id = :co;
insert into dreampulse.attendance_days (company_id, user_id, work_date, work_seconds) values (:co, :emp1, current_date - 1, 3 * 3600);
select tests.login(:admin);
select lives_ok($$select dreampulse.create_payroll_run('a0000000-0000-0000-0000-000000000000', current_date - 1, current_date - 1)$$,
  'admin creates a pay run');
select is((select (regular_minutes, overtime_minutes, base_pay, overtime_pay)::text from dreampulse.payroll_lines where user_id = :emp1),
  '(120,60,40.00,30.00)', 'hours and overtime at 1.5x');
select throws_like($$select dreampulse.create_payroll_run('a0000000-0000-0000-0000-000000000000', current_date - 1, current_date - 1)$$,
  'Another pay run already covers%', 'no two runs for the same dates');
select lives_ok($$select dreampulse.update_payroll_line((select id from dreampulse.payroll_lines where user_id = 'aaaaaaaa-0000-0000-0000-000000000002'), 10, 5, 'Weekend cover')$$,
  'admin adds a bonus and a deduction');
select is((select net from dreampulse.payroll_lines where user_id = :emp1), 75.00::numeric, 'net = 40 + 30 + 10 - 5');

-- Employees see their own payslip only after approval.
select tests.login(:emp1);
select is((select count(*)::int from dreampulse.payroll_lines), 0, 'drafts are hidden from employees');
select tests.login(:admin);
select dreampulse.set_payroll_status((select id from dreampulse.payroll_runs limit 1), 'approved');
select tests.login(:emp1);
select is((select count(*)::int from dreampulse.payroll_lines), 1, 'an approved payslip is visible to its employee');
select tests.login(:emp2);
select is((select count(*)::int from dreampulse.payroll_lines where user_id = 'aaaaaaaa-0000-0000-0000-000000000002'), 0,
  'but not to colleagues');

select * from finish();
rollback;
