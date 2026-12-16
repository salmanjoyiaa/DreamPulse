begin;
create extension if not exists pgtap with schema extensions;
\ir _fixtures.psql
select plan(6);
\set emp1 '''aaaaaaaa-0000-0000-0000-000000000002'''
\set emp2 '''aaaaaaaa-0000-0000-0000-000000000003'''

-- Uploads go to {company}/{person}/{day}/{file}. Employee 1 has an approved computer, employee 2 has none.
select tests.login(:emp1);
select lives_ok($$insert into storage.objects (bucket_id, name) values ('captures', 'a0000000-0000-0000-0000-000000000000/aaaaaaaa-0000-0000-0000-000000000002/2026-12-16/one.jpg')$$,
  'an employee with an approved computer can upload a capture');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('captures', 'a0000000-0000-0000-0000-000000000000/aaaaaaaa-0000-0000-0000-000000000003/2026-12-16/two.jpg')$$,
  '42501', null, 'not into a colleague''s folder');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('captures', 'b0000000-0000-0000-0000-000000000000/aaaaaaaa-0000-0000-0000-000000000002/2026-12-16/three.jpg')$$,
  '42501', null, 'not into another company');

select tests.login(:emp2);
select throws_ok($$insert into storage.objects (bucket_id, name) values ('captures', 'a0000000-0000-0000-0000-000000000000/aaaaaaaa-0000-0000-0000-000000000003/2026-12-16/four.jpg')$$,
  '42501', null, 'not without a computer');

select tests.logout();
insert into dreampulse.devices (company_id, user_id, name, os, fingerprint, status)
  values ('a0000000-0000-0000-0000-000000000000', :emp2, 'Laptop A2', 'windows', 'fp-a2-0000000000000000', 'pending');
select tests.login(:emp2);
select throws_ok($$insert into storage.objects (bucket_id, name) values ('captures', 'a0000000-0000-0000-0000-000000000000/aaaaaaaa-0000-0000-0000-000000000003/2026-12-16/five.jpg')$$,
  '42501', null, 'not while the computer waits for approval');
select tests.logout();
update dreampulse.devices set status = 'active' where user_id = :emp2;
select tests.login(:emp2);
select lives_ok($$insert into storage.objects (bucket_id, name) values ('captures', 'a0000000-0000-0000-0000-000000000000/aaaaaaaa-0000-0000-0000-000000000003/2026-12-16/six.jpg')$$,
  'and can once it is approved');

select * from finish();
rollback;
