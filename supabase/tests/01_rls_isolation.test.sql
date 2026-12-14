begin;
create extension if not exists pgtap with schema extensions;
\ir _fixtures.psql
select plan(32);

-- RLS is on for every table, and forced.
select is(
  (select count(*)::int from pg_tables where schemaname = 'dreampulse' and not rowsecurity), 0,
  'every dreampulse table has RLS enabled');
select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'dreampulse' and c.relkind = 'r' and not c.relforcerowsecurity), 0,
  'every dreampulse table forces RLS');

-- ---------------------------------------------------------------- employee A1
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
select is((select count(*)::int from dreampulse.time_entries), 1, 'employee sees only own time entries');
select is((select count(*)::int from dreampulse.time_entries where user_id <> auth.uid()), 0, 'employee cannot read a colleague''s time');
select is((select count(*)::int from dreampulse.captures), 1, 'employee sees only own captures');
select is((select count(*)::int from dreampulse.captures where id = 'a5000000-0000-0000-0000-000000000002'), 0,
          'employee cannot read a colleague''s capture by id (IDOR)');
select is((select count(*)::int from dreampulse.memberships), 1, 'employee sees only own membership');
select is((select count(*)::int from dreampulse.profiles), 1, 'employee sees only own profile');
select is((select count(*)::int from dreampulse.live_status where user_id <> auth.uid()), 0, 'employee cannot see colleagues'' live status');
select is((select count(*)::int from dreampulse.projects), 2, 'employee sees own company projects');
select is((select count(*)::int from dreampulse.projects where company_id = 'b0000000-0000-0000-0000-000000000000'), 0,
          'employee cannot see another tenant''s projects');
select is((select count(*)::int from dreampulse.companies), 1, 'employee sees only own company');
select is((select count(*)::int from dreampulse.audit_log where subject_user_id <> auth.uid()), 0, 'employee sees only audit entries about themselves');

select throws_ok(
  $$insert into dreampulse.time_entries (company_id, user_id, kind, started_at) values
    ('a0000000-0000-0000-0000-000000000000', auth.uid(), 'work', now())$$,
  '42501', null, 'employee cannot insert time entries directly');
select throws_ok(
  $$update dreampulse.captures set flagged = true where user_id = auth.uid()$$,
  '42501', null, 'employee cannot update captures directly');
select throws_ok(
  $$insert into dreampulse.audit_log (actor_label, action) values ('x', 'forged')$$,
  '42501', null, 'employee cannot write the audit log');
update dreampulse.memberships set role = 'admin' where user_id = auth.uid();
select is((select role from dreampulse.memberships where user_id = auth.uid()), 'employee', 'employee cannot promote themselves');
select is((select count(*)::int from storage.objects where bucket_id = 'captures'
           and (storage.foldername(name))[2] <> auth.uid()::text), 0, 'employee cannot list others'' capture objects');

-- ---------------------------------------------------------------- admin A
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is((select count(*)::int from dreampulse.time_entries), 2, 'admin sees all time entries in their company');
select is((select count(*)::int from dreampulse.time_entries where company_id = 'b0000000-0000-0000-0000-000000000000'), 0,
          'admin cannot see another tenant''s time entries');
select is((select count(*)::int from dreampulse.memberships), 3, 'admin sees their company''s members');
select is((select count(*)::int from dreampulse.captures), 2, 'admin sees capture metadata in their company');
select throws_ok(
  $$update dreampulse.companies set plan_id = 'enterprise' where id = 'a0000000-0000-0000-0000-000000000000'$$,
  '42501', null, 'admin cannot change their own plan');
select throws_ok(
  $$update dreampulse.companies set seat_limit = 999 where id = 'a0000000-0000-0000-0000-000000000000'$$,
  '42501', null, 'admin cannot raise their own seat limit');
select lives_ok(
  $$update dreampulse.companies set timezone = 'Europe/Berlin' where id = 'a0000000-0000-0000-0000-000000000000'$$,
  'admin can change their company timezone');
update dreampulse.projects set name = 'hijack' where company_id = 'b0000000-0000-0000-0000-000000000000';
select tests.logout();
select is((select count(*)::int from dreampulse.projects where name = 'hijack'), 0, 'admin cannot update another tenant''s rows');

-- ---------------------------------------------------------------- admin B
select tests.login('bbbbbbbb-0000-0000-0000-000000000001');
select is((select count(*)::int from dreampulse.captures), 0, 'admin of tenant B sees no tenant A captures');
select throws_ok(
  $$select dreampulse.reveal_capture('a5000000-0000-0000-0000-000000000001', 'checking something important')$$,
  'P0001', 'You cannot view this capture.', 'admin of tenant B cannot reveal a tenant A capture');

-- ---------------------------------------------------------------- super admin
select tests.logout();
select set_config('tests.company_total', (select count(*) from dreampulse.companies)::text, true);
select tests.login('99999999-0000-0000-0000-000000000001');
select is((select count(*)::int from dreampulse.companies), current_setting('tests.company_total')::int, 'super admin sees every company row');
select is((select count(*)::int from dreampulse.time_entries), 0, 'super admin cannot read tenant time entries directly');
select is((select count(*)::int from dreampulse.captures), 0, 'super admin cannot read tenant captures directly');

-- ---------------------------------------------------------------- anonymous
select tests.login_anon();
select throws_ok($$select count(*) from dreampulse.companies$$, '42501', null, 'anonymous users cannot read companies');

select * from finish();
rollback;
