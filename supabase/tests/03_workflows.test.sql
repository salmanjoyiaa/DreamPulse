begin;
create extension if not exists pgtap with schema extensions;
\ir _fixtures.psql
select plan(30);

-- ---------------------------------------------------------------- time tracking
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
select lives_ok($$select dreampulse.clock_in('a0000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', null, now() - interval '60 minutes', 'desktop')$$,
  'employee clocks in on an assigned project');
select throws_ok($$select dreampulse.clock_in('a0000000-0000-0000-0000-000000000000')$$,
  'P0001', 'You are already clocked in.', 'cannot clock in twice');
select throws_ok($$select dreampulse.resume_work('a0000000-0000-0000-0000-000000000000', 'a2000000-0000-0000-0000-000000000000')$$,
  'P0001', 'That project is not assigned to you.', 'cannot log time to an unassigned project');
select throws_ok($$select dreampulse.resume_work('a0000000-0000-0000-0000-000000000000', 'b1000000-0000-0000-0000-000000000000')$$,
  'P0001', 'That project is not assigned to you.', 'cannot log time to another tenant''s project');
select lives_ok($$select dreampulse.start_break('a0000000-0000-0000-0000-000000000000', false, now() - interval '40 minutes', null, 'desktop')$$,
  'employee takes a break');
select is((select status from dreampulse.live_status where user_id = auth.uid()), 'on_break', 'live status shows on break');
select lives_ok($$select dreampulse.start_break('a0000000-0000-0000-0000-000000000000', true, now() - interval '30 minutes', null, 'desktop')$$,
  'auto-break replaces the manual break');
select is((select count(*)::int from dreampulse.breaks where user_id = auth.uid()), 2, 'both breaks are recorded');
select lives_ok($$select dreampulse.resume_work('a0000000-0000-0000-0000-000000000000', null, now() - interval '20 minutes', null, 'desktop')$$,
  'employee resumes work');
select throws_ok($$select dreampulse.start_break('a0000000-0000-0000-0000-000000000000', false, now() - interval '50 minutes', null, 'desktop')$$,
  'P0001', 'This event is older than your current activity.', 'events cannot go back in time');
select lives_ok($$select dreampulse.clock_out('a0000000-0000-0000-0000-000000000000', null, null, 'desktop')$$, 'employee clocks out');
select is((select count(*)::int from dreampulse.time_entries where user_id = auth.uid() and ended_at is null), 0, 'no open entry after clock out');
select is((select status from dreampulse.live_status where user_id = auth.uid()), 'offline', 'live status shows offline');
select ok((select work_seconds >= 3600 + 1200 - 5 from dreampulse.attendance_days
           where user_id = auth.uid() and work_date = current_date), 'attendance day rolls up work time');
select ok((select break_seconds between 1195 and 1205 from dreampulse.attendance_days
           where user_id = auth.uid() and work_date = current_date), 'attendance day rolls up break time');

-- ---------------------------------------------------------------- corrections
select lives_ok($$select dreampulse.request_correction('a0000000-0000-0000-0000-000000000000', 'add_time', current_date - 1,
  'Forgot to clock in for the owner call', (current_date - 1) + time '18:00', (current_date - 1) + time '18:30',
  'a1000000-0000-0000-0000-000000000000')$$, 'employee requests a correction');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select lives_ok($$select dreampulse.review_correction((select id from dreampulse.time_corrections limit 1), true, 'OK')$$,
  'admin approves the correction');
select is((select count(*)::int from dreampulse.time_entries where source = 'correction'), 1, 'approved correction adds a time entry');
select is((select count(*)::int from dreampulse.audit_log where action = 'correction.approve'), 1, 'approval is audited');

-- ---------------------------------------------------------------- leave
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
select lives_ok($$select dreampulse.request_leave('a0000000-0000-0000-0000-000000000000', 'a6000000-0000-0000-0000-000000000000',
  date '2027-03-01', date '2027-03-05', false, 'Family trip')$$, 'employee requests leave');
select is((select days from dreampulse.leave_requests limit 1), 5.0, 'leave counts business days');
select throws_ok($$update dreampulse.leave_requests set status = 'approved'$$, '42501', null, 'employee cannot approve their own leave');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select throws_ok($$select dreampulse.review_leave((select id from dreampulse.leave_requests limit 1), false, '')$$,
  'P0001', 'Tell the employee why the request is declined.', 'declining requires a reason');
select lives_ok($$select dreampulse.review_leave((select id from dreampulse.leave_requests limit 1), true)$$, 'admin approves leave');
select is((select used_days from dreampulse.leave_balances limit 1), 5.0, 'approved leave updates the balance');

-- ---------------------------------------------------------------- capture reveal is audited and visible to the employee
select throws_ok($$select dreampulse.reveal_capture('a5000000-0000-0000-0000-000000000001', 'short')$$,
  'P0001', 'Give a reason of at least 8 characters. It is shown to the employee.', 'reveal requires a reason');
select lives_ok($$select dreampulse.reveal_capture('a5000000-0000-0000-0000-000000000001', 'Checking flagged window')$$,
  'admin reveals with a reason');
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
select is((select reason from dreampulse.audit_log where action = 'capture.view'), 'Checking flagged window',
  'employee sees who viewed their capture and why');

-- ---------------------------------------------------------------- policy approval
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select lives_ok($$select dreampulse.submit_policy((dreampulse.save_policy_draft('a0000000-0000-0000-0000-000000000000',
  '{"capture_interval_minutes": 10, "retention_days": 5}')).id)$$, 'admin drafts and publishes v2');
select tests.login('99999999-0000-0000-0000-000000000001');
select lives_ok($$select dreampulse.review_policy((select policy_id from dreampulse.pending_policy_reviews() limit 1), true, 'Approved')$$,
  'super admin approves v2');

select * from finish();
rollback;
