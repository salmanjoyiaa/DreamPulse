-- Account helpers for the server (service role only).

-- Finds a sign-in by email, including one that has no DreamPulse profile yet.
create or replace function dreampulse.find_sign_in(p_email text)
returns table (user_id uuid, has_profile boolean) language sql stable security definer set search_path = '' as $$
  select u.id, exists (select 1 from dreampulse.profiles p where p.id = u.id)
  from auth.users u where lower(u.email) = lower(trim(p_email)) and u.deleted_at is null
  limit 1;
$$;
revoke all on function dreampulse.find_sign_in(text) from public, anon, authenticated;
grant execute on function dreampulse.find_sign_in(text) to service_role;

-- Signs a person out everywhere (web and desktop). Refresh tokens go with their sessions.
create or replace function dreampulse.end_sessions(p_user uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from auth.sessions where user_id = p_user;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function dreampulse.end_sessions(uuid) from public, anon, authenticated;
grant execute on function dreampulse.end_sessions(uuid) to service_role;
