begin;
create extension if not exists pgtap with schema extensions;
\ir _fixtures.psql
select plan(7);

insert into auth.users (id, email, aud, role) values ('0f000000-0000-0000-0000-000000000001', 'Orphan@Test.dev', 'authenticated', 'authenticated');
insert into auth.sessions (id, user_id, created_at, updated_at) values (gen_random_uuid(), '0f000000-0000-0000-0000-000000000001', now(), now());

select tests.login('aaaaaaaa-0000-0000-0000-000000000001'); -- company admin
select throws_ok($$select * from dreampulse.find_sign_in('orphan@test.dev')$$, '42501', null, 'company admins cannot look up sign-ins');
select throws_ok($$select dreampulse.end_sessions('0f000000-0000-0000-0000-000000000001')$$, '42501', null, 'company admins cannot end sessions directly');

reset role;
set local role service_role;
select is((select user_id from dreampulse.find_sign_in(' orphan@test.dev ')), '0f000000-0000-0000-0000-000000000001'::uuid, 'finds a sign-in without a profile, ignoring case');
select is((select has_profile from dreampulse.find_sign_in('orphan@test.dev')), false, 'and reports that it has no profile');
select is((select count(*)::int from dreampulse.find_sign_in('nobody@test.dev')), 0, 'unknown email finds nothing');
select is(dreampulse.end_sessions('0f000000-0000-0000-0000-000000000001'), 1, 'ends the open session');
reset role;
select is((select count(*)::int from auth.sessions where user_id = '0f000000-0000-0000-0000-000000000001'), 0, 'no session is left');
select * from finish();
rollback;
