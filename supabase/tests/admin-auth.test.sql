begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

insert into auth.users(id,email) values
  ('aa300000-0000-4000-8000-000000000001','admin-auth@example.test'),
  ('aa300000-0000-4000-8000-000000000002','ordinary-auth@example.test');
insert into auth.sessions(id,user_id,not_after) values
  ('bb300000-0000-4000-8000-000000000001','aa300000-0000-4000-8000-000000000001',now()+interval '1 hour'),
  ('bb300000-0000-4000-8000-000000000002','aa300000-0000-4000-8000-000000000001',now()+interval '1 hour');
insert into public.admin_account(user_id) values ('aa300000-0000-4000-8000-000000000001');

set local role anon;
select throws_ok($$select public.get_admin_context()$$,'42501',null,'Anon cannot obtain Admin context');
reset role;
select set_config('request.jwt.claims','{"sub":"aa300000-0000-4000-8000-000000000002","session_id":"bb300000-0000-4000-8000-000000000001"}',true);
set local role authenticated;
select throws_ok($$select public.get_admin_context()$$,'42501',null,'Other user cannot use Admin session ID');
reset role;
select set_config('request.jwt.claims','{"sub":"aa300000-0000-4000-8000-000000000001","session_id":"bb300000-0000-4000-8000-000000000001"}',true);
set local role authenticated;
select is(public.get_admin_context()->>'email','admin-auth@example.test','Context returns the authorized user email');
select is(public.get_admin_context()->>'user_id','aa300000-0000-4000-8000-000000000001','Context returns only the calling Admin identity');
select ok((public.get_admin_context()->>'is_admin')::boolean,'Context authorizes live Admin session');
select ok(not (public.get_admin_context() ? 'session_id'),'Context does not expose a session identifier');
select throws_ok($$select * from private.admin_revoked_sessions$$,'42501',null,'Revocation records are private');
reset role;

-- A changed password value is sufficient to exercise this trigger; Auth owns
-- the actual password encoding and verification in the HTTP integration suite.
update auth.users set encrypted_password='fixture-changed' where id='aa300000-0000-4000-8000-000000000001';
select is((select count(*) from private.admin_revoked_sessions where user_id='aa300000-0000-4000-8000-000000000001'),2::bigint,'Password change blocks all existing sessions');
set local role authenticated;
select is(private.is_admin(),false,'Current session immediately loses Admin privileges');
select throws_ok($$select public.get_admin_context()$$,'42501',null,'Blocked session cannot restore context');
reset role;
select set_config('request.jwt.claims','{"sub":"aa300000-0000-4000-8000-000000000001","session_id":"bb300000-0000-4000-8000-000000000002"}',true);
set local role authenticated;
select is(private.is_admin(),false,'Other device session immediately loses Admin privileges');
reset role;
insert into auth.sessions(id,user_id,not_after) values ('bb300000-0000-4000-8000-000000000003','aa300000-0000-4000-8000-000000000001',now()+interval '1 hour');
select set_config('request.jwt.claims','{"sub":"aa300000-0000-4000-8000-000000000001","session_id":"bb300000-0000-4000-8000-000000000003"}',true);
set local role authenticated;
select is(private.is_admin(),true,'A new login can authorize after password change');
reset role;
update public.admin_account set is_active=false where user_id='aa300000-0000-4000-8000-000000000001';
update public.admin_account set is_active=true where user_id='aa300000-0000-4000-8000-000000000001';
set local role authenticated;
select is(private.is_admin(),false,'Re-enabling an account does not revive its old sessions');
reset role;
delete from auth.sessions where user_id='aa300000-0000-4000-8000-000000000001';
select is((select count(*) from private.admin_revoked_sessions where user_id='aa300000-0000-4000-8000-000000000001'),0::bigint,'Auth session removal cleans up revocation records');
select * from finish();
rollback;
