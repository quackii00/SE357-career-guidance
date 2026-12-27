begin;
create extension if not exists pgtap;
select plan(16);

-- Setup test auth users and admin_account
insert into auth.users(id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'admin-rpc@example.org'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'user-rpc@example.org')
on conflict (id) do nothing;

insert into auth.sessions(id, user_id, not_after) values
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', now() + interval '1 hour'),
  ('22222222-2222-4222-8222-222222222222', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', now() + interval '1 hour')
on conflict (id) do nothing;

update public.admin_account set is_active = false;
insert into public.admin_account(user_id, is_active) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true)
on conflict (user_id) do update set is_active = true;

-- 1. Anon cannot call save_program
set local role anon;
select set_config('request.jwt.claims', '{}', true);
select throws_ok(
  $$select public.save_program('{}'::jsonb, '[]'::jsonb)$$,
  '42501',
  null,
  'anon cannot call save_program'
);

-- 2. Authenticated non-admin cannot call save_program
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","session_id":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select throws_ok(
  $$select public.save_program('{}'::jsonb, '[]'::jsonb)$$,
  '42501',
  null,
  'non-admin cannot call save_program'
);

-- 3. Anon/non-admin cannot call get_dashboard
select throws_ok(
  $$select public.get_dashboard(null, null)$$,
  '42501',
  null,
  'non-admin cannot call get_dashboard'
);

-- Switch to active Admin
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","session_id":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

-- 4. get_dashboard rejects p_from >= p_to
select throws_ok(
  $$select public.get_dashboard('2026-12-20T00:00:00Z'::timestamptz, '2026-12-20T00:00:00Z'::timestamptz)$$,
  'PT400',
  'INVALID_FILTER',
  'get_dashboard rejects p_from >= p_to'
);

-- 5. get_dashboard returns valid structure and consistent counts
select is(
  ((public.get_dashboard(null, null))->'catalog'->>'active_majors')::int,
  ((public.get_dashboard(null, null))->'catalog'->>'ready_majors')::int + jsonb_array_length((public.get_dashboard(null, null))->'catalog'->'missing_mapping_majors'),
  'get_dashboard ready_majors + missing_mapping_majors = active_majors'
);

-- 6. save_program rejects extra unknown fields
select throws_ok(
  $$select public.save_program(
    jsonb_build_object(
      'major_id', (select id from public.major where is_active limit 1),
      'university_id', (select id from public.university where is_active limit 1),
      'code', 'TEST-EXTRA',
      'year', 2026,
      'is_active', true,
      'extra_field', 123
    ),
    '[]'::jsonb
  )$$,
  'PT400',
  'INVALID_CATALOG_DATA',
  'save_program rejects unknown fields in p_program'
);

-- 7. save_program rejects non-existent program UUID
select throws_ok(
  $$select public.save_program(
    jsonb_build_object(
      'id', '99999999-9999-4999-8999-999999999999',
      'major_id', (select id from public.major where is_active limit 1),
      'university_id', (select id from public.university where is_active limit 1),
      'code', 'TEST-NF',
      'year', 2026,
      'is_active', true
    ),
    '[]'::jsonb
  )$$,
  'PT404',
  'NOT_FOUND',
  'save_program returns PT404 for non-existent program id'
);

-- 8. save_program creates program without admissions
select ok(
  (public.save_program(
    jsonb_build_object(
      'major_id', (select id from public.major where is_active limit 1),
      'university_id', (select id from public.university where is_active limit 1),
      'code', 'TEST-NO-ADM',
      'year', 2026,
      'is_active', true
    ),
    '[]'::jsonb
  )->'program'->>'id') is not null,
  'save_program creates program without admissions'
);

-- 9. save_program creates program with admission and returns dataset_version
select is(
  jsonb_array_length(
    public.save_program(
      jsonb_build_object(
        'major_id', (select id from public.major where is_active limit 1),
        'university_id', (select id from public.university where is_active limit 1),
        'code', 'TEST-WITH-ADM',
        'year', 2026,
        'is_active', true
      ),
      jsonb_build_array(
        jsonb_build_object(
          'combinations', jsonb_build_array('A00'),
          'method', 'Thi THPT',
          'tuition', 25000000,
          'tuition_unit', 'VND/năm',
          'source_url', 'https://example.org/adm',
          'checked_at', current_date::text
        )
      )
    )->'admissions'
  ),
  1,
  'save_program creates program with 1 admission'
);

-- 10. save_program rejects tuition with >2 decimal places
select throws_ok(
  $$select public.save_program(
    jsonb_build_object(
      'major_id', (select id from public.major where is_active limit 1),
      'university_id', (select id from public.university where is_active limit 1),
      'code', 'TEST-PREC',
      'year', 2026,
      'is_active', true
    ),
    jsonb_build_array(
      jsonb_build_object(
        'combinations', jsonb_build_array('A00'),
        'method', 'Thi THPT',
        'tuition', 123.456,
        'tuition_unit', 'VND/năm',
        'source_url', 'https://example.org/adm',
        'checked_at', current_date::text
      )
    )
  )$$,
  'PT400',
  'INVALID_CATALOG_DATA',
  'save_program rejects tuition with >2 decimal places'
);

-- 11. save_program rejects tuition without tuition_unit
select throws_ok(
  $$select public.save_program(
    jsonb_build_object(
      'major_id', (select id from public.major where is_active limit 1),
      'university_id', (select id from public.university where is_active limit 1),
      'code', 'TEST-UNIT',
      'year', 2026,
      'is_active', true
    ),
    jsonb_build_array(
      jsonb_build_object(
        'combinations', null,
        'method', null,
        'tuition', 1000000,
        'tuition_unit', null,
        'source_url', 'https://example.org/adm',
        'checked_at', current_date::text
      )
    )
  )$$,
  'PT400',
  'INVALID_CATALOG_DATA',
  'save_program rejects tuition without tuition_unit'
);

-- 12. save_program rejects duplicate admission id in same request
select throws_ok(
  $$select public.save_program(
    jsonb_build_object(
      'id', (select id from public.program where code = 'TEST-WITH-ADM' limit 1),
      'major_id', (select id from public.major where is_active limit 1),
      'university_id', (select id from public.university where is_active limit 1),
      'code', 'TEST-WITH-ADM',
      'year', 2026,
      'is_active', true
    ),
    jsonb_build_array(
      jsonb_build_object(
        'id', (select id from public.admission_info where program_id = (select id from public.program where code = 'TEST-WITH-ADM' limit 1) limit 1),
        'combinations', jsonb_build_array('A00'),
        'method', 'Thi THPT',
        'tuition', 25000000,
        'tuition_unit', 'VND/năm',
        'source_url', 'https://example.org/adm',
        'checked_at', current_date::text
      ),
      jsonb_build_object(
        'id', (select id from public.admission_info where program_id = (select id from public.program where code = 'TEST-WITH-ADM' limit 1) limit 1),
        'combinations', jsonb_build_array('A01'),
        'method', 'Thi THPT',
        'tuition', 25000000,
        'tuition_unit', 'VND/năm',
        'source_url', 'https://example.org/adm',
        'checked_at', current_date::text
      )
    )
  )$$,
  'PT400',
  'INVALID_CATALOG_DATA',
  'save_program rejects duplicate admission id in same payload'
);

-- 13. save_program with p_admissions=[] preserves existing admissions
select ok(
  (public.save_program(
    jsonb_build_object(
      'id', (select id from public.program where code = 'TEST-WITH-ADM' limit 1),
      'major_id', (select id from public.major where is_active limit 1),
      'university_id', (select id from public.university where is_active limit 1),
      'code', 'TEST-WITH-ADM',
      'year', 2026,
      'is_active', true
    ),
    '[]'::jsonb
  )->'admissions') = '[]'::jsonb
  and exists (
    select 1 from public.admission_info
    where program_id = (select id from public.program where code = 'TEST-WITH-ADM' limit 1)
  ),
  'save_program with empty p_admissions preserves existing admissions'
);

-- 14. save_program cannot update admission belonging to another program
select throws_ok(
  $$select public.save_program(
    jsonb_build_object(
      'id', (select id from public.program where code = 'TEST-NO-ADM' limit 1),
      'major_id', (select id from public.major where is_active limit 1),
      'university_id', (select id from public.university where is_active limit 1),
      'code', 'TEST-NO-ADM',
      'year', 2026,
      'is_active', true
    ),
    jsonb_build_array(
      jsonb_build_object(
        'id', (select id from public.admission_info where program_id = (select id from public.program where code = 'TEST-WITH-ADM' limit 1) limit 1),
        'combinations', jsonb_build_array('A00'),
        'method', 'Thi THPT',
        'tuition', 25000000,
        'tuition_unit', 'VND/năm',
        'source_url', 'https://example.org/adm',
        'checked_at', current_date::text
      )
    )
  )$$,
  'PT404',
  'NOT_FOUND',
  'save_program rejects updating admission of another program'
);

-- 15. get_dashboard feedback total = helpful + not_helpful
select is(
  ((public.get_dashboard(null, null))->'feedback'->>'total')::int,
  ((public.get_dashboard(null, null))->'feedback'->>'helpful')::int + ((public.get_dashboard(null, null))->'feedback'->>'not_helpful')::int,
  'get_dashboard feedback total = helpful + not_helpful'
);

-- 16. get_dashboard returns null helpful_percent when total = 0
select is(
  (public.get_dashboard('2020-01-01T00:00:00Z'::timestamptz, '2020-01-02T00:00:00Z'::timestamptz)->'feedback'->>'helpful_percent'),
  null,
  'get_dashboard returns null helpful_percent when total = 0'
);

select * from finish();
rollback;
