begin;
create extension if not exists pgtap with schema extensions;
\ir _fixtures.psql
select plan(13);
\set co '''a0000000-0000-0000-0000-000000000000'''
\set admin '''aaaaaaaa-0000-0000-0000-000000000001'''
\set emp1 '''aaaaaaaa-0000-0000-0000-000000000002'''
\set emp2 '''aaaaaaaa-0000-0000-0000-000000000003'''

-- ------------------------------------------------------------ date of birth
select tests.login(:emp1);
select throws_like($$select dreampulse.set_my_birthday(current_date - 365)$$, 'Enter a real date of birth%', 'a child''s date is refused');
select is(dreampulse.set_my_birthday((current_date - interval '30 years')::date), (current_date - interval '30 years')::date,
  'an employee saves their date of birth');
select is((dreampulse.complete_onboarding('Employee A1', '+923001234567', null, date '1994-03-09')).date_of_birth, date '1994-03-09',
  'onboarding saves it too');
select dreampulse.set_my_birthday((current_date - interval '30 years')::date);
select throws_ok($$update dreampulse.profiles set date_of_birth = '1990-01-01' where id = auth.uid()$$, '42501', null,
  'it cannot be written around the checks');

select tests.login(:emp2);
select dreampulse.set_my_birthday((current_date + 3 - interval '25 years')::date);
select is((select count(*)::int from dreampulse.upcoming_birthdays(:co, 0)), 1, 'one birthday today');
select is((select full_name from dreampulse.upcoming_birthdays(:co, 0)), 'Employee A1', 'a colleague sees whose birthday it is');
select is((select next_birthday from dreampulse.upcoming_birthdays(:co, 0)), (now() at time zone 'UTC')::date,
  'the next birthday is shown, not the year of birth');
select is((select days_away from dreampulse.upcoming_birthdays(:co, 7) where user_id = :emp2), 3, 'upcoming birthdays count the days');
select is((select count(*)::int from dreampulse.profiles where id = :emp1), 0, 'colleagues still cannot read each other''s profile');
select is(dreampulse.company_sender(:co), 'Admin A', 'wishes come from the owner');

select tests.login('bbbbbbbb-0000-0000-0000-000000000001');
select is((select count(*)::int from dreampulse.upcoming_birthdays(:co, 7)), 0, 'another company sees nothing');

-- ------------------------------------------------------------ captures during a break
select tests.logout();
insert into dreampulse.time_entries (company_id, user_id, kind, started_at, ended_at, source)
values (:co, :emp1, 'break', now() - interval '10 minutes', null, 'desktop');
select tests.login(:emp1);
select is((dreampulse.record_capture(:co, 'a4000000-0000-0000-0000-000000000000', now() - interval '1 minute',
  'a0000000-0000-0000-0000-000000000000/aaaaaaaa-0000-0000-0000-000000000002/b.jpg', null)).project_id, null,
  'a screenshot during a break is kept, without a project');
select throws_like($$select dreampulse.record_capture('a0000000-0000-0000-0000-000000000000', 'a4000000-0000-0000-0000-000000000000',
  now() - interval '20 hours', 'a0000000-0000-0000-0000-000000000000/aaaaaaaa-0000-0000-0000-000000000002/c.jpg', null)$$,
  'Captures are only taken while you are clocked in%', 'but never while clocked out');

select * from finish();
rollback;
