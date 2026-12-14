-- Scheduled jobs that run through /api/cron/* with the service role.

-- Desktop devices whose person is clocked in but which stopped sending heartbeats. The live board
-- shows these as "stale"; this job records the count so the platform can alert on it.
create or replace function dreampulse.run_stale_devices(p_minutes int default 5)
returns int language plpgsql security definer set search_path = '' as $$
declare v int;
begin
  select count(*) into v
  from dreampulse.live_status l
  join dreampulse.companies c on c.id = l.company_id and c.status = 'active'
  where l.device_id is not null
    and l.status in ('working', 'on_break', 'auto_break', 'idle')
    and l.last_heartbeat_at < now() - make_interval(mins => p_minutes);
  update dreampulse.jobs set last_run_at = now(), last_status = 'ok', last_error = null, attempts = 0,
    next_run_at = now() + interval '5 minutes'
  where id = 'stale_devices';
  return v;
end $$;

-- Housekeeping: expired rate-limit windows, health checks older than 30 days, heartbeats older than 14 days.
create or replace function dreampulse.prune_operational()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a int; b int; c int;
begin
  delete from dreampulse.rate_limits where window_start < now() - interval '1 day';
  get diagnostics a = row_count;
  delete from dreampulse.health_checks where at < now() - interval '30 days';
  get diagnostics b = row_count;
  delete from dreampulse.device_heartbeats where at < now() - interval '14 days';
  get diagnostics c = row_count;
  return jsonb_build_object('rate_limits', a, 'health_checks', b, 'heartbeats', c);
end $$;

update dreampulse.jobs set description = 'Finds desktop devices that stopped sending heartbeats while their person is clocked in'
where id = 'stale_devices';

revoke all on function dreampulse.run_stale_devices(int) from public, anon, authenticated;
revoke all on function dreampulse.prune_operational() from public, anon, authenticated;
grant execute on function dreampulse.run_stale_devices(int) to service_role;
grant execute on function dreampulse.prune_operational() to service_role;

notify pgrst, 'reload schema';
