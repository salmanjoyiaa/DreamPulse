-- Demo realism: marks seed admins as enrolled in two-step verification so the platform console
-- shows a believable mix. Service role only, and refuses any user that is not demo data. The
-- factors are unusable (random secret) and are removed with their auth users by purge_seed_batch.
create or replace function dreampulse.seed_mfa_factors(p_users uuid[])
returns int language plpgsql security definer set search_path = '' as $$
declare v int;
begin
  if exists (select 1 from unnest(p_users) u(id)
             left join dreampulse.profiles p on p.id = u.id
             where p.seed_batch_id is null) then
    raise exception 'seed_mfa_factors only accepts demo users' using errcode = 'P0001', hint = 'forbidden';
  end if;
  insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, secret, created_at, updated_at)
  select gen_random_uuid(), u.id, 'Authenticator', 'totp', 'verified', encode(extensions.gen_random_bytes(20), 'hex'), now(), now()
  from unnest(p_users) u(id)
  where not exists (select 1 from auth.mfa_factors f where f.user_id = u.id and f.status = 'verified');
  get diagnostics v = row_count;
  return v;
end $$;
revoke all on function dreampulse.seed_mfa_factors(uuid[]) from public, anon, authenticated;
grant execute on function dreampulse.seed_mfa_factors(uuid[]) to service_role;
notify pgrst, 'reload schema';
