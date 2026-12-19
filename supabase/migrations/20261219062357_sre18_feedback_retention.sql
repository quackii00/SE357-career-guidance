create function private.purge_expired_feedback()
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  affected bigint;
begin
  delete from public.feedback
  where created_at <= transaction_timestamp() - interval '90 days';
  get diagnostics affected = row_count;
  return affected;
end;
$$;
revoke all on function private.purge_expired_feedback()
from public, anon, authenticated, service_role;

create extension if not exists pg_cron;

-- Expired rows are already excluded by the read RPC, even between job runs.
select cron.schedule(
  'sre18-feedback-retention',
  '0 * * * *',
  'select private.purge_expired_feedback();'
);
