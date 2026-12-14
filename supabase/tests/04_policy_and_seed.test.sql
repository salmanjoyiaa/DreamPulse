begin;
create extension if not exists pgtap with schema extensions;
\ir _fixtures.psql
select plan(9);

-- Policy versioning: one active version, previous retired.
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select dreampulse.submit_policy((dreampulse.save_policy_draft('a0000000-0000-0000-0000-000000000000', '{"retention_days": 3}')).id);
select throws_ok($$select dreampulse.review_policy((select id from dreampulse.capture_policies where status = 'pending_approval'), true)$$,
  'P0001', 'Only platform super admins can do this.', 'company admins cannot approve their own policy');
select tests.login('99999999-0000-0000-0000-000000000001');
select dreampulse.review_policy((select policy_id from dreampulse.pending_policy_reviews() where company_id = 'a0000000-0000-0000-0000-000000000000'), true, 'ok');
select tests.logout();
select is((select version from dreampulse.capture_policies where company_id = 'a0000000-0000-0000-0000-000000000000' and status = 'active'),
  2, 'v2 is active');
select is((select status from dreampulse.capture_policies where company_id = 'a0000000-0000-0000-0000-000000000000' and version = 1),
  'retired', 'v1 is retired');
select is((select retention_days from dreampulse.capture_policies where company_id = 'a0000000-0000-0000-0000-000000000000' and status = 'active'),
  3, 'draft settings carried into the approved version');

-- Seed purge removes only its batch.
insert into dreampulse.seed_batches (id, label, status) values ('5eed0000-0000-0000-0000-000000000000', 'test', 'loaded');
select tests.make_user('5eed0000-0000-0000-0000-0000000000a1', 'seed.user@test.dev', 'Seed User', true);
update dreampulse.profiles set seed_batch_id = '5eed0000-0000-0000-0000-000000000000' where id = '5eed0000-0000-0000-0000-0000000000a1';
insert into dreampulse.companies (id, slug, name, seed_batch_id) values
  ('5eed0000-0000-0000-0000-0000000000c1', 'seed-co', 'Seed Co', '5eed0000-0000-0000-0000-000000000000');
insert into dreampulse.memberships (company_id, user_id, role, username, seed_batch_id) values
  ('5eed0000-0000-0000-0000-0000000000c1', '5eed0000-0000-0000-0000-0000000000a1', 'admin', 'seed.user', '5eed0000-0000-0000-0000-000000000000');
insert into dreampulse.time_entries (company_id, user_id, kind, started_at, ended_at, seed_batch_id) values
  ('5eed0000-0000-0000-0000-0000000000c1', '5eed0000-0000-0000-0000-0000000000a1', 'work', now() - interval '2 hours', now() - interval '1 hour',
   '5eed0000-0000-0000-0000-000000000000');
insert into dreampulse.audit_log (actor_label, action, seed_batch_id) values ('Seed', 'seed.example', '5eed0000-0000-0000-0000-000000000000');

-- A real row inside a seed company blocks the purge.
insert into dreampulse.departments (company_id, name) values ('5eed0000-0000-0000-0000-0000000000c1', 'Real department');
select throws_ok($$select dreampulse.purge_seed_batch('5eed0000-0000-0000-0000-000000000000')$$,
  'P0001', '1 real records were added to demo companies. Move or delete them first; demo data was not deleted.',
  'purge refuses when real rows depend on demo companies');
delete from dreampulse.departments where name = 'Real department';

select lives_ok($$select dreampulse.purge_seed_batch('5eed0000-0000-0000-0000-000000000000')$$, 'purge succeeds');
select is((select count(*)::int from dreampulse.companies where id = '5eed0000-0000-0000-0000-0000000000c1'), 0, 'seed companies removed');
select is((select count(*)::int from auth.users where id = '5eed0000-0000-0000-0000-0000000000a1'), 0, 'seed auth user removed');
select is((select count(*)::int from dreampulse.companies where id in ('a0000000-0000-0000-0000-000000000000', 'b0000000-0000-0000-0000-000000000000')), 2, 'real companies untouched');

select * from finish();
rollback;
