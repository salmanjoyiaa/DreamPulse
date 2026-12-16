begin;
create extension if not exists pgtap with schema extensions;
\ir _fixtures.psql
select plan(34);
\set co '''a0000000-0000-0000-0000-000000000000'''
\set admin '''aaaaaaaa-0000-0000-0000-000000000001'''
\set emp1 '''aaaaaaaa-0000-0000-0000-000000000002'''
\set emp2 '''aaaaaaaa-0000-0000-0000-000000000003'''
\set adminb '''bbbbbbbb-0000-0000-0000-000000000001'''

-- One full past week, Monday to Sunday, with a Monday-to-Friday 09:00-17:00 timetable (7 h after break).
create temp table wk as select (date_trunc('week', current_date) - interval '7 days')::date as mon;
grant select on wk to authenticated;
update dreampulse.companies set feature_overrides = '{"payroll": true}' where id = :co;
update dreampulse.memberships set joined_at = now() - interval '60 days' where company_id = :co;
delete from dreampulse.attendance_days where company_id = :co;
delete from dreampulse.shift_assignments where company_id = :co;
insert into dreampulse.shifts (id, company_id, name, starts_at, ends_at, break_minutes)
values ('a5000000-0000-0000-0000-000000000009', :co, 'Payroll day', '09:00', '17:00', 60);
insert into dreampulse.shift_assignments (company_id, user_id, shift_id, effective_from)
select :co, u, 'a5000000-0000-0000-0000-000000000009', current_date - 60 from unnest(array[:emp1, :emp2]::uuid[]) u;
-- Both people: Monday 20 min late, Tuesday 40 late, Wednesday 30 late and one hour short, Thursday fine, Friday missed.
insert into dreampulse.attendance_days (company_id, user_id, work_date, first_in, work_seconds, goal_seconds, late_minutes, status)
select :co, u, mon + o, (mon + o + time '09:00') at time zone 'UTC', secs, 25200, late, 'complete'
from wk, unnest(array[:emp1, :emp2]::uuid[]) u, (values (0, 25200, 20), (1, 25200, 40), (2, 21600, 30), (3, 25200, 0)) t(o, secs, late);

select tests.login(:admin);
-- ------------------------------------------------------------ weekly pay and currency
select lives_ok($$select dreampulse.set_payroll_settings('a0000000-0000-0000-0000-000000000000', '{"currency": "pkr", "pay_frequency": "weekly", "remind_days_before": 3}')$$, 'currency, period and reminder are saved');
select is((select (currency, pay_frequency, remind_admin, remind_days_before)::text from dreampulse.payroll_settings where company_id = :co), '(PKR,weekly,t,3)', 'settings are stored');
select throws_ok($$select dreampulse.set_payroll_settings('a0000000-0000-0000-0000-000000000000', '{"remind_days_before": 40}')$$, '23514', null, 'the reminder is at most 14 days ahead');
select lives_ok($$select dreampulse.set_pay_rate('a0000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000002', 'weekly', 10000, current_date - 40)$$, 'weekly pay');
select lives_ok($$select dreampulse.set_pay_rate('a0000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000003', 'hourly', 500, current_date - 40)$$, 'hourly pay');
select throws_like($$select dreampulse.set_pay_rate('a0000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000003', 'daily', 500)$$, 'Choose hourly, weekly or monthly%', 'other pay types are refused');

-- ------------------------------------------------------------ without policies nothing is charged
select lives_ok($$select dreampulse.create_payroll_run('a0000000-0000-0000-0000-000000000000', (select mon from wk), (select mon + 6 from wk))$$, 'pay run for the week');
select is((select (late_count, late_minutes, absent_days, short_minutes, expected_minutes)::text from dreampulse.payroll_lines where user_id = :emp1), '(3,90,1,60,2100)', 'lateness, absence and short hours are measured');
select is((select (base_pay, fines, net)::text from dreampulse.payroll_lines where user_id = :emp1), '(10000.00,0.00,10000.00)', 'a full week pays the weekly amount');

-- ------------------------------------------------------------ policies
select lives_ok($$select dreampulse.save_payroll_policy('a0000000-0000-0000-0000-000000000000', '{"name": "Late arrival", "kind": "late", "charge": "fixed", "amount": 300, "grace_minutes": 25, "free_times": 1}')$$, 'fixed late fine');
select lives_ok($$select dreampulse.save_payroll_policy('a0000000-0000-0000-0000-000000000000', '{"name": "Three lates, half a day", "kind": "late", "charge": "day_percent", "amount": 50, "every_times": 3}')$$, 'every three lates');
select lives_ok($$select dreampulse.save_payroll_policy('a0000000-0000-0000-0000-000000000000', '{"name": "Absent without leave", "kind": "absence", "charge": "day_percent", "amount": 100}')$$, 'unpaid absence');
select lives_ok($$select dreampulse.save_payroll_policy('a0000000-0000-0000-0000-000000000000', '{"name": "Missing hours", "kind": "short_hours", "charge": "lost_time", "grace_minutes": 15}')$$, 'unpaid missing hours');
select throws_like($$select dreampulse.save_payroll_policy('a0000000-0000-0000-0000-000000000000', '{"name": "Bad", "kind": "absence", "charge": "per_minute", "amount": 1}')$$, 'Choose how%', 'absence has no minutes to charge');
select throws_like($$select dreampulse.save_payroll_policy('a0000000-0000-0000-0000-000000000000', '{"name": "Bad", "kind": "late", "charge": "fixed", "amount": -5}')$$, 'Enter an amount above 0%', 'amounts are positive');
select lives_ok($$select dreampulse.recalculate_payroll_run((select id from dreampulse.payroll_runs where company_id = 'a0000000-0000-0000-0000-000000000000'))$$, 'recalculate with policies');
-- Weekly 10000 = 2000 a day, 250 an hour: 300 (one of two lates over grace) + 1000 + 2000 + 250.
select is((select (fines, net)::text from dreampulse.payroll_lines where user_id = :emp1), '(3550.00,6450.00)', 'every policy is charged to the salary');
select is((select jsonb_agg(x ->> 'name' order by x ->> 'name')::text from dreampulse.payroll_lines, jsonb_array_elements(fine_details) x where user_id = :emp1),
  '["Absent without leave", "Late arrival", "Missing hours", "Three lates, half a day"]', 'the payslip lists each charge by name');
-- Hourly: 27 h at 500; only the late policies apply: 300 + half of 8 h x 500.
select is((select (base_pay, fines, net)::text from dreampulse.payroll_lines where user_id = :emp2), '(13500.00,2300.00,11200.00)', 'hourly staff are not charged twice for time they are not paid for');
select is((select total_fines from dreampulse.payroll_runs where company_id = :co), 5850.00::numeric, 'the run totals the charges');

select tests.logout();
select is((select absent from dreampulse_private.payroll_facts(:co, :emp1, (select mon - 14 from wk), (select mon + 6 from wk))), 1, 'days before the first clock-in are not absences');
select tests.login(:admin);

-- ------------------------------------------------------------ waive, edit, switch off, delete
select lives_ok($$select dreampulse.update_payroll_line((select id from dreampulse.payroll_lines where user_id = 'aaaaaaaa-0000-0000-0000-000000000002'), 100, 0, 'First month', true)$$, 'waive for one person');
select is((select net from dreampulse.payroll_lines where user_id = :emp1), 10100.00::numeric, 'a waived charge is not taken off');
select dreampulse.recalculate_payroll_run((select id from dreampulse.payroll_runs where company_id = :co));
select is((select (fines_waived, net)::text from dreampulse.payroll_lines where user_id = :emp1), '(t,10100.00)', 'recalculating keeps the waiver');
select dreampulse.save_payroll_policy(:co, '{"active": false}', (select id from dreampulse.payroll_policies where name like 'Three%'));
select dreampulse.save_payroll_policy(:co, '{"max_amount": 200}', (select id from dreampulse.payroll_policies where name = 'Late arrival'));
select dreampulse.recalculate_payroll_run((select id from dreampulse.payroll_runs where company_id = :co));
select is((select fines from dreampulse.payroll_lines where user_id = :emp2), 200.00::numeric, 'a limit and switching off both apply');
select tests.login(:emp1);
select is((select count(*)::int from dreampulse.payroll_policies), 3, 'employees read the active rules only');
select is((select count(*)::int from dreampulse.payroll_reminders), 0, 'reminders are for admins');
select throws_ok($$select dreampulse.save_payroll_policy('a0000000-0000-0000-0000-000000000000', '{"name": "No fines", "kind": "late", "charge": "fixed", "amount": 1}')$$, 'P0001', null, 'employees cannot change policies');
select tests.login(:adminb);
select is((select count(*)::int from dreampulse.payroll_policies), 0, 'another company sees none of them');
select tests.login(:admin);
select dreampulse.delete_payroll_policy((select id from dreampulse.payroll_policies where name = 'Missing hours'));
select is((select count(*)::int from dreampulse.payroll_policies), 3, 'a policy can be deleted');

-- ------------------------------------------------------------ reminders
select lives_ok($$select dreampulse.save_payroll_reminder('a0000000-0000-0000-0000-000000000000', 'Check overtime', 'weekly', 5)$$, 'weekly reminder');
select throws_like($$select dreampulse.save_payroll_reminder('a0000000-0000-0000-0000-000000000000', 'Check overtime', 'weekly', 9)$$, 'Choose the day%', 'a week has seven days');
select dreampulse.save_payroll_reminder(:co, 'Pay tax', 'monthly', 31, true, (select id from dreampulse.payroll_reminders limit 1));
select dreampulse.complete_payroll_reminder((select id from dreampulse.payroll_reminders limit 1), current_date);
select is((select (title, cadence, weekday, month_day, done_through = current_date)::text from dreampulse.payroll_reminders), '("Pay tax",monthly,,31,t)', 'edited and marked as done');
select dreampulse.delete_payroll_reminder((select id from dreampulse.payroll_reminders limit 1));
select is((select count(*)::int from dreampulse.payroll_reminders), 0, 'and deleted');

select * from finish();
rollback;
