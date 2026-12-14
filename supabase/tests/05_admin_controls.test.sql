begin;
create extension if not exists pgtap with schema extensions;
\ir _fixtures.psql
select plan(22);

-- ---------------------------------------------------------------- feature switches
select tests.login('aaaaaaaa-0000-0000-0000-000000000001'); -- company admin, not super admin
select throws_ok($$select dreampulse.set_company_features('a0000000-0000-0000-0000-000000000000', '{"screenshots": true}')$$,
  'P0001', null, 'a company admin cannot change their own features');
select ok('attendance' = any(dreampulse.company_features('a0000000-0000-0000-0000-000000000000')), 'members can read their company features');
select throws_ok($$select dreampulse.company_features('b0000000-0000-0000-0000-000000000000')$$,
  'P0001', null, 'nobody reads another company''s features');
select tests.login('99999999-0000-0000-0000-000000000001');
select ok(not ('leave' = any(dreampulse.set_company_features('a0000000-0000-0000-0000-000000000000', '{"leave": false, "attendance": false}', 'test')) ),
  'super admin can switch a plan feature off');
select ok('attendance' = any(dreampulse.company_features('a0000000-0000-0000-0000-000000000000')), 'attendance cannot be switched off');
select throws_ok($$select dreampulse.set_company_features('a0000000-0000-0000-0000-000000000000', '{"root_shell": true}')$$,
  'P0001', null, 'unknown feature keys are refused');

-- ---------------------------------------------------------------- platform settings
select lives_ok($$select dreampulse.set_platform_settings('{"contact_email": "sales@test.dev", "desktop_windows_url": "https://example.com/a.exe"}')$$, 'super admin saves settings');
select throws_ok($$select dreampulse.set_platform_settings('{"desktop_windows_url": "javascript:alert(1)"}')$$, 'P0001', null, 'download links must be https');
select throws_ok($$select dreampulse.set_platform_settings('{"evil_key": "x"}')$$, '23514', null, 'unknown setting keys are refused');
select tests.login('aaaaaaaa-0000-0000-0000-000000000002'); -- employee
select throws_ok($$select dreampulse.set_platform_settings('{"contact_email": "x@evil.example"}')$$, 'P0001', null, 'employees cannot change platform settings');
select is((select count(*)::int from dreampulse.platform_settings), 0, 'employees cannot read platform settings directly');
select is(dreampulse.download_links() ->> 'desktop_windows_url', 'https://example.com/a.exe', 'members get download links');
select tests.logout();
set local role anon;
select is(dreampulse.public_settings(), '{"contact_email": "sales@test.dev"}'::jsonb, 'anonymous visitors see only the public contact settings');
select throws_ok($$select dreampulse.download_links()$$, '42501', null, 'anonymous visitors cannot get installer links');
reset role;

-- ---------------------------------------------------------------- permanent deletion
select tests.login('aaaaaaaa-0000-0000-0000-000000000002'); -- employee
select throws_ok($$select dreampulse.delete_member('a0000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000003', 'trying to delete')$$,
  'P0001', null, 'employees cannot delete colleagues');
select tests.login('bbbbbbbb-0000-0000-0000-000000000001'); -- admin of tenant B
select throws_ok($$select dreampulse.delete_member('a0000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000003', 'cross tenant')$$,
  'P0001', null, 'an admin cannot delete people in another company');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select throws_ok($$select dreampulse.delete_member('a0000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000003', 'still active person')$$,
  'P0001', 'Deactivate this person before deleting them permanently.', 'active people must be deactivated first');
update dreampulse.memberships set status = 'deactivated' where user_id = 'aaaaaaaa-0000-0000-0000-000000000003';
select throws_ok($$select dreampulse.delete_member('a0000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000003', 'short')$$,
  'P0001', null, 'a reason of 8+ characters is required');
select lives_ok($$select dreampulse.delete_member('a0000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000003', 'left the company in 2026')$$, 'admin deletes a deactivated person');
select is((select count(*)::int from dreampulse.audit_log where action = 'member.delete' and subject_user_id = 'aaaaaaaa-0000-0000-0000-000000000003'), 1, 'deletion is audited');

-- ---------------------------------------------------------------- super admins
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select throws_ok($$select dreampulse.set_platform_admin('aaaaaaaa-0000-0000-0000-000000000001', true)$$, 'P0001', null, 'admins cannot make themselves super admin');
select tests.login('99999999-0000-0000-0000-000000000001');
select throws_ok($$select dreampulse.set_platform_admin('99999999-0000-0000-0000-000000000001', false)$$, 'P0001', null, 'super admins cannot remove themselves');

select * from finish();
rollback;
