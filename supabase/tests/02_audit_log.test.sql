begin;
create extension if not exists pgtap with schema extensions;
\ir _fixtures.psql
select plan(7);

select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select lives_ok($$select dreampulse.flag_capture('a5000000-0000-0000-0000-000000000001', true, 'Looks unrelated')$$,
  'admin flags a capture');
select tests.logout();

select is((select count(*)::int from dreampulse.audit_log where action = 'capture.flag' and target_id = 'a5000000-0000-0000-0000-000000000001'), 1, 'the flag is audited');

-- Append-only, even for the table owner.
select throws_ok($$update dreampulse.audit_log set action = 'tampered'$$, '42501', null, 'audit rows cannot be updated (owner)');
select throws_ok($$delete from dreampulse.audit_log$$, '42501', null, 'audit rows cannot be deleted (owner)');
select throws_ok($$truncate dreampulse.audit_log$$, '42501', null, 'audit log cannot be truncated (owner)');

set local role service_role;
select throws_ok($$update dreampulse.audit_log set action = 'tampered'$$, '42501', null, 'service role cannot update audit rows');
select throws_ok($$delete from dreampulse.audit_log$$, '42501', null, 'service role cannot delete audit rows');
reset role;

select * from finish();
rollback;
