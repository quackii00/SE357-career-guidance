begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

select is((select count(*) from pg_tables where schemaname = 'public' and rowsecurity), 12::bigint, 'RLS enabled on all 12 application tables');
select ok(has_column_privilege('authenticated', 'public.major', 'code', 'INSERT'), 'Authenticated role has scoped catalog column grants');
select ok(not has_column_privilege('authenticated', 'public.major', 'id', 'INSERT'), 'Client cannot supply system IDs');
select ok(not has_column_privilege('authenticated', 'public.major_subject', 'version', 'UPDATE'), 'Mapping versions are server managed');
select ok(not has_table_privilege('anon', 'public.feedback', 'SELECT'), 'Anon cannot read raw feedback');
select ok(not has_table_privilege('authenticated', 'public.feedback', 'SELECT'), 'Admin clients cannot read raw feedback');
select ok(not has_table_privilege('authenticated', 'public.admin_account', 'INSERT'), 'Clients cannot self-provision Admin');
select ok(not has_table_privilege('authenticated', 'public.program', 'INSERT'), 'Program writes require a trusted multi-table operation');
select ok(not has_function_privilege('authenticated', 'private.purge_expired_feedback()', 'EXECUTE'), 'Clients cannot purge feedback');
select is((select count(*) from cron.job where jobname = 'sre18-feedback-retention' and schedule = '0 * * * *' and active), 1::bigint, 'Hourly retention job installed once');

insert into auth.users(id, email) values
  ('a0000000-0000-4000-8000-000000000001', 'task28-admin@example.test'),
  ('a0000000-0000-4000-8000-000000000002', 'task28-user@example.test');
insert into auth.sessions(id, user_id, not_after) values
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', now() + interval '1 hour'),
  ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000002', now() + interval '1 hour');
insert into public.admin_account(user_id) values ('a0000000-0000-4000-8000-000000000001');
select throws_ok($$insert into public.admin_account(user_id) values('a0000000-0000-4000-8000-000000000002')$$, '23505', null, 'Only one Admin account can be active');
insert into public.major(id, code, name, description, careers, source_url, checked_at, is_active) values
  ('c0000000-0000-4000-8000-000000000001', 'T28_ACTIVE', 'Test active', 'Test description', 'Test careers', 'https://example.org/test', current_date, true),
  ('c0000000-0000-4000-8000-000000000002', 'T28_INACTIVE', 'Test inactive', 'Test description', 'Test careers', 'https://example.org/test', current_date, false);
insert into public.subject(code, name, is_active) values ('T28_OFF', 'Task28 inactive subject', false);
insert into public.university(id, code, name, address, region_id, website)
select 'd0000000-0000-4000-8000-000000000001', 'T28_SCHOOL', 'Test school', 'Test address', id, 'https://example.org'
from public.region where name = 'Miền Nam';
insert into public.program(id, major_id, university_id, code, year)
values ('e0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'T28_PROGRAM', 2026);

set local role anon;
select is((select count(*) from public.major where code = 'T28_ACTIVE'), 1::bigint, 'Anon sees active major');
select is((select count(*) from public.major where code = 'T28_INACTIVE'), 0::bigint, 'Anon cannot see inactive major');
select is((select count(*) from public.dataset_version), 1::bigint, 'Only current dataset version is public');
select throws_ok($$select * from public.feedback$$, '42501', null, 'Raw feedback read is denied');
select throws_ok($$insert into public.subject(code,name) values('T28_ANON','Anon write')$$, '42501', null, 'Anon catalog write is denied');
select lives_ok($$select public.submit_feedback('f0000000-0000-4000-8000-000000000001', false, '<script>test</script>')$$, 'Public feedback accepts false without executing content');
select throws_ok($$select public.submit_feedback('f0000000-0000-4000-8000-000000000001', true, null)$$, '23505', null, 'Duplicate session feedback is rejected by database');
select throws_ok($$select public.submit_feedback('f0000000-0000-4000-8000-000000000002', true, repeat('a',501))$$, '22023', null, '501-character feedback is rejected');
select lives_ok($$select public.submit_feedback('f0000000-0000-4000-8000-000000000002', true, repeat('😀',500))$$, '500 Unicode code points are accepted');
select throws_ok($$select public.submit_feedback(null, true, null)$$, '22023', null, 'Missing feedback session is rejected');
select throws_ok($$select public.submit_feedback('f0000000-0000-4000-8000-000000000003', null, null)$$, '22023', null, 'Missing helpfulness is rejected');
select throws_ok($$select * from public.list_feedback()$$, '42501', null, 'Anon cannot list feedback');

reset role;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000002","session_id":"b0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select is(private.is_admin(), false, 'Ordinary authenticated user is not Admin');
select throws_ok($$insert into public.subject(code,name) values('T28_USER','User write')$$, '42501', null, 'Ordinary authenticated user cannot write catalog');
select throws_ok($$select * from public.list_feedback()$$, '42501', null, 'Ordinary user cannot read feedback RPC');

reset role;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","session_id":"b0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select is(private.is_admin(), true, 'Active Admin with matching live session is authorized');
select is((select count(*) from public.major where code = 'T28_INACTIVE'), 1::bigint, 'Admin sees inactive catalog records');
select lives_ok($$insert into public.major(code,name,description,careers,source_url,checked_at) values(' t28_new ',' New major ','Description','Careers','https://example.org/new',current_date)$$, 'Admin can create major using editable columns');
select is((select name from public.major where code = 'T28_NEW'), 'New major', 'Catalog strings and code are normalized');
select throws_ok($$insert into public.major(code,name,description,careers,source_url,checked_at) values('t28_new','Duplicate','Description','Careers','https://example.org/new',current_date)$$, '23505', null, 'Normalized code cannot be duplicated');
select throws_ok($$insert into public.major(code,name,description,careers,source_url,checked_at) values('T28_URL','Bad URL','Description','Careers','javascript:alert(1)',current_date)$$, '22023', null, 'Non-HTTP source URL is rejected');
select throws_ok($$insert into public.major(code,name,description,careers,source_url,checked_at) values('T28_DATE','Future date','Description','Careers','https://example.org',current_date+1)$$, '23514', null, 'Future source check date is rejected');
select throws_ok($$insert into public.major(code,name,careers,source_url,checked_at) values('T28_NULL','Missing description','Careers','https://example.org',current_date)$$, '23502', null, 'Required catalog fields are enforced');
select throws_ok($$update public.major set id = gen_random_uuid() where code = 'T28_NEW'$$, '42501', null, 'Client cannot update system IDs');
select throws_ok($$delete from public.major where code = 'T28_NEW'$$, '42501', null, 'Hard delete is denied');
select lives_ok($$insert into public.major_subject(major_id,subject_id,rationale,source_url,checked_at) select 'c0000000-0000-4000-8000-000000000001',id,'Test rationale','https://example.org/test',current_date from public.subject where code = 'TOAN'$$, 'Mapping version is assigned automatically');
select throws_ok($$insert into public.major_subject(major_id,subject_id,rationale,source_url,checked_at) select 'c0000000-0000-4000-8000-000000000001',id,'Test rationale','https://example.org/test',current_date from public.subject where code = 'T28_OFF'$$, '23503', null, 'Active mapping cannot use inactive subject');
select throws_ok($$update public.major_subject set version=1 where major_id='c0000000-0000-4000-8000-000000000001'$$, '42501', null, 'Client cannot overwrite mapping version');
select throws_ok($$update public.major_subject set major_id='c0000000-0000-4000-8000-000000000002' where major_id='c0000000-0000-4000-8000-000000000001'$$, '42501', null, 'Client cannot reassign mapping key');
select lives_ok($$update public.major set is_active=false where code='T28_ACTIVE'$$, 'Admin can deactivate linked major');
select throws_ok($$select * from public.list_feedback(now(),now()-interval '1 day')$$, 'PT400', null, 'Invalid feedback date interval is rejected');

reset role;
insert into public.feedback(session_id,is_helpful,created_at) values
  ('f0000000-0000-4000-8000-000000000010', true, now()-interval '90 days'),
  ('f0000000-0000-4000-8000-000000000011', false, now()-interval '91 days'),
  ('f0000000-0000-4000-8000-000000000012', false, now()-interval '90 days'+interval '1 second');
set local role authenticated;
select is((select count(*) from public.list_feedback()), 3::bigint, 'Feedback at exact 90-day boundary is hidden');
select is((select count(*) from public.list_feedback(null,null,false)), 2::bigint, 'Helpful=false filter is respected');
select ok((select bool_and(comment is null) from public.list_feedback()), 'Unverified comments are withheld');
select ok((select bool_and(not (to_jsonb(f) ? 'session_id')) from public.list_feedback() f), 'Feedback RPC never returns session IDs');

reset role;
create temp table version_before as select max(version) as version from public.dataset_version;
select throws_ok($$insert into public.major(code,name,description,careers,source_url,checked_at) values('T28_ROLLBACK','Invalid','Description','Careers','https://example.org',current_date+1)$$, '23514', null, 'Invalid write rolls back its transaction effects');
select is((select max(version) from public.dataset_version), (select version from version_before), 'Rejected write does not advance dataset version');
select throws_ok($$insert into public.program(major_id,university_id,code,year) values('c0000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000001','T28_INACTIVE_PARENT',2026)$$, '23503', null, 'Active program cannot reference inactive major');
select throws_ok($$insert into public.admission_info(program_id,combinations,source_url,checked_at) values('e0000000-0000-4000-8000-000000000001',array['A00',' a00 '],'https://example.org',current_date)$$, '22023', null, 'Duplicate normalized admission combinations are rejected');
select throws_ok($$insert into public.admission_info(program_id,tuition,source_url,checked_at) values('e0000000-0000-4000-8000-000000000001',100,'https://example.org',current_date)$$, '23514', null, 'Tuition requires matching unit');
select is(private.purge_expired_feedback(), 2::bigint, 'Retention removes both expired records');
select is((select count(*) from public.feedback), 3::bigint, 'Retention preserves unexpired feedback');

select set_config('request.jwt.claims', '{}', true);
set local role anon;
select is((select count(*) from public.program where id='e0000000-0000-4000-8000-000000000001'), 0::bigint, 'Inactive major hides its active programs');
select is((select count(*) from public.major_subject where major_id='c0000000-0000-4000-8000-000000000001'), 0::bigint, 'Inactive major hides its mappings');

reset role;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","session_id":"b0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
update public.admin_account set is_active=false where user_id='a0000000-0000-4000-8000-000000000001';
set local role authenticated;
select is(private.is_admin(), false, 'Inactive Admin account is denied despite a live session');
reset role;
update public.admin_account set is_active=true where user_id='a0000000-0000-4000-8000-000000000001';
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","session_id":"b0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select is(private.is_admin(), false, 'A session belonging to another user does not grant Admin');
reset role;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","session_id":"b0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
update auth.sessions set not_after = now()-interval '1 second' where id='b0000000-0000-4000-8000-000000000001';
set local role authenticated;
select is(private.is_admin(), false, 'Expired session is rejected despite valid Admin account');
select throws_ok($$insert into public.subject(code,name) values('T28_EXPIRED','Expired session')$$, '42501', null, 'Expired session cannot write');
reset role;
delete from auth.sessions where id='b0000000-0000-4000-8000-000000000001';
set local role authenticated;
select is(private.is_admin(), false, 'Revoked session is rejected despite unchanged JWT claims');
select throws_ok($$select * from public.list_feedback()$$, '42501', null, 'Revoked session cannot list feedback');

reset role;
select * from finish();
rollback;
