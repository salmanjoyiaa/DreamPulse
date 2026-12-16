begin;
create extension if not exists pgtap with schema extensions;
\ir _fixtures.psql
select plan(32);
\set A '''a0000000-0000-0000-0000-000000000000'''
\set admin '''aaaaaaaa-0000-0000-0000-000000000001'''
\set emp1 '''aaaaaaaa-0000-0000-0000-000000000002'''
\set emp2 '''aaaaaaaa-0000-0000-0000-000000000003'''

-- ---------------------------------------------------------------- who clocks in, and from where
select tests.login(:emp1);
select throws_ok($$select dreampulse.clock_in('a0000000-0000-0000-0000-000000000000', null, null, null, 'web')$$,
  'P0001', 'Clock in from the DreamPulse desktop app.', 'employees cannot clock in from the website');
select lives_ok($$select dreampulse.clock_in('a0000000-0000-0000-0000-000000000000')$$, 'employees clock in from the desktop app');
select tests.login(:admin);
select throws_like($$select dreampulse.clock_in('a0000000-0000-0000-0000-000000000000')$$, 'Admins do not clock in%', 'admins are not tracked');
select lives_ok($$update dreampulse.memberships set role = 'admin' where user_id = 'aaaaaaaa-0000-0000-0000-000000000002'$$, 'an employee becomes an admin');
select tests.logout();
select is((select count(*)::int from dreampulse.time_entries where user_id = :emp1 and ended_at is null), 0, 'which stops their running clock');
select is((select count(*)::int from dreampulse.live_status where user_id = :emp1), 0, 'and takes them off the live board');
update dreampulse.memberships set role = 'employee' where user_id = :emp1;
select tests.login(:admin);
select is((select count(*)::int from dreampulse.attendance_summary(:A, current_date - 2, current_date + 1) where user_id = :admin), 0, 'reports leave admins out');

-- ---------------------------------------------------------------- meetings: creating
select lives_ok($$select dreampulse.save_meeting('a0000000-0000-0000-0000-000000000000', 'Weekly sync', now() + interval '2 hours', 30,
  'https://meet.google.com/abc-defg-hij', array['aaaaaaaa-0000-0000-0000-000000000002']::uuid[], 'Numbers')$$, 'an admin creates a meeting');
select throws_ok($$select dreampulse.save_meeting('a0000000-0000-0000-0000-000000000000', 'Bad link', now() + interval '2 hours', 30,
  'javascript:alert(1)', array['aaaaaaaa-0000-0000-0000-000000000002']::uuid[])$$, 'P0001', null, 'only https links are accepted');
select throws_ok($$select dreampulse.save_meeting('a0000000-0000-0000-0000-000000000000', 'Nobody', now() + interval '2 hours', 30,
  'https://meet.google.com/abc', '{}'::uuid[])$$, 'P0001', 'Add at least one person.', 'a meeting needs people');
select throws_ok($$select dreampulse.save_meeting('a0000000-0000-0000-0000-000000000000', 'Outsider', now() + interval '2 hours', 30,
  'https://meet.google.com/abc', array['bbbbbbbb-0000-0000-0000-000000000001']::uuid[])$$, 'P0001', null, 'people of another company cannot be added');
select throws_ok($$select dreampulse.save_meeting('a0000000-0000-0000-0000-000000000000', 'Yesterday', now() - interval '1 day', 30,
  'https://meet.google.com/abc', array['aaaaaaaa-0000-0000-0000-000000000002']::uuid[])$$, 'P0001', 'Pick a time in the future.', 'not in the past');
select throws_ok($$select dreampulse.save_meeting('b0000000-0000-0000-0000-000000000000', 'Elsewhere', now() + interval '2 hours', 30,
  'https://meet.google.com/abc', array['bbbbbbbb-0000-0000-0000-000000000001']::uuid[])$$, 'P0001', null, 'not in another company');
select throws_ok($$insert into dreampulse.meetings (company_id, title, starts_at, ends_at, join_url)
  values ('a0000000-0000-0000-0000-000000000000', 'Direct', now(), now() + interval '1 hour', 'https://x.test')$$, '42501', null, 'no direct writes');

-- ---------------------------------------------------------------- meetings: the person invited
select tests.login(:emp1);
select is((select title from dreampulse.my_meetings(:A)), 'Weekly sync', 'the attendee sees the meeting');
select is((select organizer from dreampulse.my_meetings(:A)), 'Admin A', 'and who organised it');
select is((select seen_at from dreampulse.my_meetings(:A)), null, 'it counts as new');
select lives_ok($$select dreampulse.mark_meetings_seen('a0000000-0000-0000-0000-000000000000')$$, 'opening the page marks it as seen');
select isnt((select seen_at from dreampulse.my_meetings(:A)), null, 'it is no longer new');
select is((select dreampulse.join_meeting(id) from dreampulse.my_meetings(:A)), 'https://meet.google.com/abc-defg-hij', 'joining returns the link');
select isnt((select joined_at from dreampulse.my_meetings(:A)), null, 'and is recorded');
select throws_ok($$select dreampulse.save_meeting('a0000000-0000-0000-0000-000000000000', 'Mine', now() + interval '2 hours', 30,
  'https://meet.google.com/abc', array['aaaaaaaa-0000-0000-0000-000000000002']::uuid[])$$, 'P0001', null, 'employees cannot create meetings');
select throws_ok($$select dreampulse.cancel_meeting((select id from dreampulse.meetings limit 1))$$, 'P0001', null, 'or cancel them');

-- ---------------------------------------------------------------- meetings: everyone else
select tests.login(:emp2);
select is((select count(*)::int from dreampulse.meetings), 0, 'a colleague who is not invited sees nothing');
select is((select count(*)::int from dreampulse.my_meetings(:A)), 0, 'and has no meetings');
select tests.login('bbbbbbbb-0000-0000-0000-000000000001');
select is((select count(*)::int from dreampulse.meetings) + (select count(*)::int from dreampulse.meeting_attendees), 0, 'another company sees nothing');

-- ---------------------------------------------------------------- moving and cancelling
select tests.login(:admin);
select lives_ok($$select dreampulse.save_meeting('a0000000-0000-0000-0000-000000000000', 'Weekly sync', now() + interval '5 hours', 45,
  'https://meet.google.com/abc-defg-hij', array['aaaaaaaa-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000003']::uuid[], 'Numbers',
  (select id from dreampulse.meetings limit 1))$$, 'the admin moves it and adds someone');
select is((select count(*)::int from dreampulse.meeting_attendees where seen_at is null), 2, 'everyone is told again');
select lives_ok($$select dreampulse.cancel_meeting((select id from dreampulse.meetings limit 1))$$, 'and cancels it');
select is((select count(*)::int from dreampulse.audit_log where action like 'meeting.%'), 3, 'each change is in the audit log');
select tests.login(:emp2);
select is((select status || coalesce(join_url, '') from dreampulse.my_meetings(:A)), 'cancelled', 'attendees see the cancellation and no link');
select throws_ok($$select dreampulse.join_meeting((select id from dreampulse.meetings limit 1))$$, 'P0001', 'This meeting was cancelled.', 'a cancelled meeting cannot be joined');

select * from finish();
rollback;
