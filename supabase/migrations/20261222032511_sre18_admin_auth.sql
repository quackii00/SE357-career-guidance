-- Session authorization is separate from JWT signature validity.
create table private.admin_revoked_sessions (
  session_id uuid primary key references auth.sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  revoked_at timestamptz not null default clock_timestamp()
);
alter table private.admin_revoked_sessions enable row level security;
revoke all on private.admin_revoked_sessions from public, anon, authenticated, service_role;
create index admin_revoked_sessions_user_idx on private.admin_revoked_sessions(user_id);

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_account a
    join auth.sessions s on s.user_id = a.user_id
    where a.user_id = auth.uid() and a.is_active
      and s.id::text = auth.jwt() ->> 'session_id'
      and (s.not_after is null or s.not_after > now())
      and not exists (
        select 1 from private.admin_revoked_sessions r where r.session_id = s.id
      )
  )
$$;

-- Block every existing session in the password-change transaction, including
-- the current session. Refreshing a token for the same session cannot restore it.
create function private.invalidate_admin_sessions()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  target_user uuid;
begin
  if tg_table_schema = 'auth' then
    target_user := new.id;
    if not exists (select 1 from public.admin_account where user_id = target_user) then
      return new;
    end if;
  else
    target_user := new.user_id;
  end if;
  insert into private.admin_revoked_sessions(session_id, user_id)
  select s.id, s.user_id from auth.sessions s where s.user_id = target_user
  on conflict (session_id) do nothing;
  return new;
end;
$$;
revoke all on function private.invalidate_admin_sessions() from public, anon, authenticated, service_role;

create trigger revoke_admin_sessions_on_password_change
after update of encrypted_password on auth.users
for each row when (old.encrypted_password is distinct from new.encrypted_password)
execute function private.invalidate_admin_sessions();

create trigger revoke_admin_sessions_on_deactivation
after update of is_active on public.admin_account
for each row when (old.is_active and not new.is_active)
execute function private.invalidate_admin_sessions();

create function private.get_admin_context()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return (
    select jsonb_build_object(
      'user_id', u.id, 'email', u.email, 'is_admin', true,
      'server_time', transaction_timestamp()
    ) from auth.users u where u.id = auth.uid()
  );
end;
$$;
revoke all on function private.get_admin_context() from public, anon, authenticated, service_role;
grant execute on function private.get_admin_context() to authenticated;

create function public.get_admin_context()
returns jsonb language sql stable security invoker set search_path = ''
as $$ select private.get_admin_context() $$;
revoke all on function public.get_admin_context() from public, anon, authenticated, service_role;
grant execute on function public.get_admin_context() to authenticated;
