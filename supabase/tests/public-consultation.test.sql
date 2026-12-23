-- Task 29: isolated business fixtures. Rollback keeps seed and version unchanged.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

insert into public.subject(id,code,name,is_active) values
  ('29000000-0000-4000-8000-000000000001','T29_S1','Môn kiểm thử 1',true),
  ('29000000-0000-4000-8000-000000000002','T29_S2','Môn kiểm thử 2',true),
  ('29000000-0000-4000-8000-000000000003','T29_S3','Môn kiểm thử 3',true),
  ('29000000-0000-4000-8000-000000000004','T29_S4','Môn kiểm thử 4',true),
  ('29000000-0000-4000-8000-000000000005','T29_S5','Môn kiểm thử 5',false);
insert into public.interest(id,code,name,is_active) values
  ('29000000-0000-4000-8000-000000000011','T29_I11','Sở thích kiểm thử 11',true),
  ('29000000-0000-4000-8000-000000000012','T29_I12','Sở thích kiểm thử 12',true),
  ('29000000-0000-4000-8000-000000000013','T29_I13','Sở thích kiểm thử 13',true),
  ('29000000-0000-4000-8000-000000000014','T29_I14','Sở thích kiểm thử 14',true),
  ('29000000-0000-4000-8000-000000000015','T29_I15','Sở thích kiểm thử 15',true);
insert into public.region(id,name) values
  ('29000000-0000-4000-8000-000000000021','Khu vực T29 Nam'),
  ('29000000-0000-4000-8000-000000000022','Khu vực T29 Bắc');
insert into public.major(id,code,name,description,careers,source_url,checked_at) values
  ('29000000-0000-4000-8000-000000000101','T29_A','Ngành kiểm thử A','Mô tả kiểm thử','Nghề minh họa','https://example.org/test',current_date),
  ('29000000-0000-4000-8000-000000000102','T29_B','Ngành kiểm thử B','Mô tả kiểm thử','Nghề minh họa','https://example.org/test',current_date),
  ('29000000-0000-4000-8000-000000000103','T29_C','Ngành kiểm thử C','Mô tả kiểm thử','Nghề minh họa','https://example.org/test',current_date),
  ('29000000-0000-4000-8000-000000000104','T29_C2','Ngành kiểm thử C2','Mô tả kiểm thử','Nghề minh họa','https://example.org/test',current_date),
  ('29000000-0000-4000-8000-000000000105','T29_D','Ngành kiểm thử D','Mô tả kiểm thử','Nghề minh họa','https://example.org/test',current_date),
  ('29000000-0000-4000-8000-000000000106','T29_E','Ngành kiểm thử E','Mô tả kiểm thử','Nghề minh họa','https://example.org/test',current_date),
  ('29000000-0000-4000-8000-000000000107','T29_F','Ngành kiểm thử F','Mô tả kiểm thử','Nghề minh họa','https://example.org/test',current_date),
  ('29000000-0000-4000-8000-000000000108','T29_G','Ngành kiểm thử G','Mô tả kiểm thử','Nghề minh họa','https://example.org/test',current_date),
  ('29000000-0000-4000-8000-000000000109','T29_H','Ngành kiểm thử H','Mô tả kiểm thử','Nghề minh họa','https://example.org/test',current_date),
  ('29000000-0000-4000-8000-000000000110','T29_I','Ngành kiểm thử I','Mô tả kiểm thử','Nghề minh họa','https://example.org/test',current_date),
  ('29000000-0000-4000-8000-000000000111','T29_J','Ngành kiểm thử J','Mô tả kiểm thử','Nghề minh họa','https://example.org/test',current_date);
insert into public.major_subject(major_id,subject_id,rationale,source_url,checked_at,version) values
  ('29000000-0000-4000-8000-000000000101','29000000-0000-4000-8000-000000000001','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000101','29000000-0000-4000-8000-000000000002','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000102','29000000-0000-4000-8000-000000000001','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000102','29000000-0000-4000-8000-000000000002','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000103','29000000-0000-4000-8000-000000000001','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000104','29000000-0000-4000-8000-000000000001','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000105','29000000-0000-4000-8000-000000000001','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000105','29000000-0000-4000-8000-000000000002','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000106','29000000-0000-4000-8000-000000000001','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000107','29000000-0000-4000-8000-000000000003','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000108','29000000-0000-4000-8000-000000000001','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000109','29000000-0000-4000-8000-000000000001','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000109','29000000-0000-4000-8000-000000000002','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000110','29000000-0000-4000-8000-000000000001','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000110','29000000-0000-4000-8000-000000000002','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000111','29000000-0000-4000-8000-000000000001','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000111','29000000-0000-4000-8000-000000000002','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version());
insert into public.major_interest(major_id,interest_id,rationale,source_url,checked_at,version) values
  ('29000000-0000-4000-8000-000000000101','29000000-0000-4000-8000-000000000011','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000101','29000000-0000-4000-8000-000000000012','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000102','29000000-0000-4000-8000-000000000011','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000103','29000000-0000-4000-8000-000000000011','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000103','29000000-0000-4000-8000-000000000012','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000104','29000000-0000-4000-8000-000000000011','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000104','29000000-0000-4000-8000-000000000012','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000105','29000000-0000-4000-8000-000000000013','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000106','29000000-0000-4000-8000-000000000011','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000107','29000000-0000-4000-8000-000000000011','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000107','29000000-0000-4000-8000-000000000012','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000108','29000000-0000-4000-8000-000000000013','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000110','29000000-0000-4000-8000-000000000011','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000110','29000000-0000-4000-8000-000000000012','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version()),
  ('29000000-0000-4000-8000-000000000111','29000000-0000-4000-8000-000000000015','Căn cứ kiểm thử','https://example.org/mapping',current_date,private.current_version());
insert into public.major_subject(major_id,subject_id,rationale,source_url,checked_at,version,is_active) values
  ('29000000-0000-4000-8000-000000000107','29000000-0000-4000-8000-000000000001','Ánh xạ đã ngừng','https://example.org/mapping',current_date,private.current_version(),false);
insert into public.university(id,code,name,address,region_id,website) values
  ('29000000-0000-4000-8000-000000000031','T29_U31','Trường kiểm thử 31','Địa chỉ kiểm thử','29000000-0000-4000-8000-000000000021','https://example.org/university'),
  ('29000000-0000-4000-8000-000000000032','T29_U32','Trường kiểm thử 32','Địa chỉ kiểm thử','29000000-0000-4000-8000-000000000022','https://example.org/university'),
  ('29000000-0000-4000-8000-000000000033','T29_U33','Trường kiểm thử 33','Địa chỉ kiểm thử','29000000-0000-4000-8000-000000000021','https://example.org/university');
insert into public.program(id,major_id,university_id,year,code) values
  ('29000000-0000-4000-8000-000000000201','29000000-0000-4000-8000-000000000102','29000000-0000-4000-8000-000000000032',2026,'T29_B0'),
  ('29000000-0000-4000-8000-000000000202','29000000-0000-4000-8000-000000000103','29000000-0000-4000-8000-000000000031',2026,'T29_C'),
  ('29000000-0000-4000-8000-000000000203','29000000-0000-4000-8000-000000000104','29000000-0000-4000-8000-000000000031',2026,'T29_C2'),
  ('29000000-0000-4000-8000-000000000204','29000000-0000-4000-8000-000000000105','29000000-0000-4000-8000-000000000031',2026,'T29_D'),
  ('29000000-0000-4000-8000-000000000205','29000000-0000-4000-8000-000000000106','29000000-0000-4000-8000-000000000031',2026,'T29_E'),
  ('29000000-0000-4000-8000-000000000206','29000000-0000-4000-8000-000000000107','29000000-0000-4000-8000-000000000031',2026,'T29_F_NEW'),
  ('29000000-0000-4000-8000-000000000207','29000000-0000-4000-8000-000000000107','29000000-0000-4000-8000-000000000032',2026,'T29_F_NORTH'),
  ('29000000-0000-4000-8000-000000000208','29000000-0000-4000-8000-000000000107','29000000-0000-4000-8000-000000000031',2025,'T29_F_OLD'),
  ('29000000-0000-4000-8000-000000000209','29000000-0000-4000-8000-000000000107','29000000-0000-4000-8000-000000000033',2026,'T29_F_OFF_SCHOOL'),
  ('29000000-0000-4000-8000-000000000210','29000000-0000-4000-8000-000000000107','29000000-0000-4000-8000-000000000031',2026,'T29_F_OFF_PROGRAM');
insert into public.admission_info(id,program_id,tuition,tuition_unit,combinations,method,source_url,checked_at) values
  ('29000000-0000-4000-8000-000000000301','29000000-0000-4000-8000-000000000201',0,'VND/năm',array['A00','D01'],null,'https://example.org/admissions',current_date),
  ('29000000-0000-4000-8000-000000000302','29000000-0000-4000-8000-000000000202',20000000,'VND/học kỳ',array['A00','D01'],null,'https://example.org/admissions',current_date),
  ('29000000-0000-4000-8000-000000000303','29000000-0000-4000-8000-000000000203',null,null,null,null,'https://example.org/admissions',current_date),
  ('29000000-0000-4000-8000-000000000304','29000000-0000-4000-8000-000000000205',10000000,'VND/năm',array['A00','D01'],null,'https://example.org/admissions',current_date),
  ('29000000-0000-4000-8000-000000000305','29000000-0000-4000-8000-000000000205',30000000,'VND/năm',array['A00','D01'],null,'https://example.org/admissions',current_date),
  ('29000000-0000-4000-8000-000000000306','29000000-0000-4000-8000-000000000206',20000000,'VND/năm',array['A00','D01'],null,'https://example.org/admissions',current_date),
  ('29000000-0000-4000-8000-000000000307','29000000-0000-4000-8000-000000000207',15000000,'VND/năm',array['A00','D01'],null,'https://example.org/admissions',current_date),
  ('29000000-0000-4000-8000-000000000308','29000000-0000-4000-8000-000000000208',20000000,'VND/năm',array['A00','D01'],null,'https://example.org/admissions',current_date),
  ('29000000-0000-4000-8000-000000000309','29000000-0000-4000-8000-000000000209',20000000,'VND/năm',array['A00','D01'],null,'https://example.org/admissions',current_date),
  ('29000000-0000-4000-8000-000000000310','29000000-0000-4000-8000-000000000210',20000000,'VND/năm',array['A00','D01'],null,'https://example.org/admissions',current_date),
  ('29000000-0000-4000-8000-000000000311','29000000-0000-4000-8000-000000000206',null,null,null,null,'https://example.org/admissions',current_date);
update public.major set is_active=false where id='29000000-0000-4000-8000-000000000110';
update public.interest set is_active=false where id='29000000-0000-4000-8000-000000000015';
update public.university set is_active=false where id='29000000-0000-4000-8000-000000000033';
update public.program set is_active=false where id='29000000-0000-4000-8000-000000000210';
select set_config('task29.version',private.current_version()::text,true);
select set_config('task29.feedback_count',(select count(*)::text from public.feedback),true);
set local role anon;

select is((public.get_public_catalog()->>'dataset_version'), current_setting('task29.version'), 'Catalog version is current and encoded as text');
select ok((jsonb_typeof(public.get_public_catalog()->'dataset_version') = 'string'), 'Catalog version has JSON string type');
select ok((not exists (select 1 from jsonb_array_elements(public.get_public_catalog()->'subjects') j where j->>'id'='29000000-0000-4000-8000-000000000005')), 'Inactive subject excluded');
select ok((not exists (select 1 from jsonb_array_elements(public.get_public_catalog()->'interests') j where j->>'id'='29000000-0000-4000-8000-000000000015')), 'Inactive interest excluded');
select ok((exists (select 1 from jsonb_array_elements(public.get_public_catalog()->'regions') j where j->>'id'='29000000-0000-4000-8000-000000000021')), 'Regions returned');
select is((public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[])->>'eligible_count'), '7', 'Seven eligible majors before limit');
select is((public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[])->>'filtered_count'), '7', 'Unfiltered count equals eligible count');
select is((jsonb_array_length(public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[])->'results')), 5, 'Top five only');
select is(((select string_agg(j->'major'->>'code',',' order by n) from jsonb_array_elements((public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[]))->'results') with ordinality as rr(j,n))), 'T29_A,T29_B,T29_C,T29_C2,T29_D', 'Exact score tie subject count and code ranking');
select is(((public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[])->'results'->0->>'score')::numeric), 100::numeric, 'Exact full match 100 percent');
select is(((public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[])->'results'->1->>'score')::numeric), 75::numeric, '75 percent half interest match');
select is(((public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[])->'results'->4->>'score')::numeric), 50::numeric, 'Threshold inclusive at 50 percent');
select is((public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[])->'results'->0->'program_ids'), '[]'::jsonb, 'No active program still eligible without filters');
select is((public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[])->'results'->0->>'selected_subject_count'), '2', 'Subject denominator retained');
select is((public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[])->'results'->0->>'selected_interest_count'), '2', 'Interest denominator retained');
select ok(((public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[])->'results'->0->'matched_subjects'->0) ?& array['id','code','name','rationale','source_url','checked_at']), 'Explanation includes criteria and mapping source');
select is(((select string_agg(j->'major'->>'code',',' order by n) from jsonb_array_elements((public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[],p_region_id=>'29000000-0000-4000-8000-000000000021',p_tuition_min=>15000000,p_tuition_max=>25000000))->'results') with ordinality as rr(j,n))), 'T29_F', 'Filter entire eligible set before top five');
select is((public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[],p_region_id=>'29000000-0000-4000-8000-000000000021',p_tuition_min=>15000000,p_tuition_max=>25000000)->>'eligible_count'), '7', 'Filtering preserves eligible count');
select is((public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[],p_region_id=>'29000000-0000-4000-8000-000000000021',p_tuition_min=>15000000,p_tuition_max=>25000000)->>'filtered_count'), '1', 'Only valid matching program and admission qualify');
select is(((public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[],p_region_id=>'29000000-0000-4000-8000-000000000021',p_tuition_min=>15000000,p_tuition_max=>25000000)->'results'->0->>'score')::numeric), 50::numeric, 'Score unchanged by filters');
select is(((select string_agg(j #>> '{}',',' order by n) from jsonb_array_elements((public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[],p_region_id=>'29000000-0000-4000-8000-000000000021',p_tuition_min=>15000000,p_tuition_max=>25000000)->'results'->0->'program_ids')) with ordinality as rr(j,n))), '29000000-0000-4000-8000-000000000206,29000000-0000-4000-8000-000000000208', 'Only matching active programs sorted by year');
select is((public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[],p_region_id=>'29000000-0000-4000-8000-000000000021',p_tuition_min=>15000000,p_tuition_max=>25000000)->'results'->0->'matched_subjects'), '[]'::jsonb, 'Inactive subject mapping is never counted');
select is(((select string_agg(j->'major'->>'code',',' order by n) from jsonb_array_elements((public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[],p_tuition_min=>0,p_tuition_max=>0))->'results') with ordinality as rr(j,n))), 'T29_B', 'Fee zero is valid and distinct from unknown fee');
select is((public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[],p_region_id=>'29000000-0000-4000-8000-000000000021',p_tuition_max=>0)->>'empty_reason'), 'FILTERS_NO_MATCH', 'Region and tuition must match the same eligible program');
select is((public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[],p_region_id=>'29000000-0000-4000-8000-000000000021',p_tuition_max=>0)->'results'), '[]'::jsonb, 'Filtered no match returns empty array');
select is(((select string_agg(j->'major'->>'code',',' order by n) from jsonb_array_elements((public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[],p_region_id=>'29000000-0000-4000-8000-000000000021'))->'results') with ordinality as rr(j,n))), 'T29_C,T29_C2,T29_D,T29_E,T29_F', 'Region only allows unknown or no admission fee');
select is((public.recommend_majors(array['29000000-0000-4000-8000-000000000004']::uuid[],array['29000000-0000-4000-8000-000000000014']::uuid[])->>'empty_reason'), 'NO_ELIGIBLE_MAJOR', 'No eligible major distinct from filters no match');
select is((public.recommend_majors(array['29000000-0000-4000-8000-000000000004']::uuid[],array['29000000-0000-4000-8000-000000000014']::uuid[])->>'eligible_count'), '0', 'Zero matches count');
select is((public.recommend_majors(array['29000000-0000-4000-8000-000000000004']::uuid[],array['29000000-0000-4000-8000-000000000014']::uuid[])->'results'), '[]'::jsonb, 'No eligible major returns empty array');
select throws_ok($$select public.recommend_majors(null,array['29000000-0000-4000-8000-000000000011']::uuid[])$$, 'PT400', 'INVALID_CRITERIA', 'Null subjects rejected');
select throws_ok($$select public.recommend_majors('{}'::uuid[],array['29000000-0000-4000-8000-000000000011']::uuid[])$$, 'PT400', 'INVALID_CRITERIA', 'Empty subjects rejected');
select throws_ok($$select public.recommend_majors(array['29000000-0000-4000-8000-000000000001']::uuid[],'{}'::uuid[])$$, 'PT400', 'INVALID_CRITERIA', 'Empty interests rejected');
select throws_ok($$select public.recommend_majors(array['29000000-0000-4000-8000-000000000001',null]::uuid[],array['29000000-0000-4000-8000-000000000011']::uuid[])$$, 'PT400', 'INVALID_CRITERIA', 'Null member rejected');
select throws_ok($$select public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000001']::uuid[],array['29000000-0000-4000-8000-000000000011']::uuid[])$$, 'PT400', 'INVALID_CRITERIA', 'Duplicate subjects rejected');
select throws_ok($$select public.recommend_majors(array['29000000-0000-4000-8000-000000000001']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000011']::uuid[])$$, 'PT400', 'INVALID_CRITERIA', 'Duplicate interests rejected');
select throws_ok($$select public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000999']::uuid[],array['29000000-0000-4000-8000-000000000011']::uuid[])$$, 'PT400', 'INVALID_CRITERIA', 'Unknown subject ID rejected');
select throws_ok($$select public.recommend_majors(array['29000000-0000-4000-8000-000000000001']::uuid[],array['29000000-0000-4000-8000-000000000999']::uuid[])$$, 'PT400', 'INVALID_CRITERIA', 'Unknown interest ID rejected');
select throws_ok($$select public.recommend_majors(array['29000000-0000-4000-8000-000000000005']::uuid[],array['29000000-0000-4000-8000-000000000011']::uuid[])$$, 'PT400', 'INVALID_CRITERIA', 'Inactive subject ID rejected');
select throws_ok($$select public.recommend_majors(array['29000000-0000-4000-8000-000000000001']::uuid[],array['29000000-0000-4000-8000-000000000015']::uuid[])$$, 'PT400', 'INVALID_CRITERIA', 'Inactive interest ID rejected');
select throws_ok($$select public.recommend_majors(array[['29000000-0000-4000-8000-000000000001'],['29000000-0000-4000-8000-000000000002']]::uuid[],array['29000000-0000-4000-8000-000000000011']::uuid[])$$, 'PT400', 'INVALID_CRITERIA', 'Invalid multidimensional criteria rejected');
select throws_ok($$select public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[],p_region_id=>'29000000-0000-4000-8000-000000000999')$$, 'PT400', 'INVALID_FILTER', 'Unknown region rejected');
select throws_ok($$select public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[],p_tuition_min=>-1)$$, 'PT400', 'INVALID_FILTER', 'Negative fee rejected');
select throws_ok($$select public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[],p_tuition_max=>-1)$$, 'PT400', 'INVALID_FILTER', 'Negative upper fee rejected');
select throws_ok($$select public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[],p_tuition_min=>10,p_tuition_max=>5)$$, 'PT400', 'INVALID_FILTER', 'Inverted fee bounds rejected');
select throws_ok($$select public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[],p_tuition_min=>'NaN'::numeric)$$, 'PT400', 'INVALID_FILTER', 'NaN filter rejected');
select throws_ok($$select public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[],p_tuition_max=>'Infinity'::numeric)$$, 'PT400', 'INVALID_FILTER', 'Infinite filter rejected');
select throws_ok($$select public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[],p_expected_version=>1)$$, 'PT409', 'DATASET_CHANGED', 'Stale version rejected');
select is((public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[],p_expected_version=>current_setting('task29.version')::bigint)->>'dataset_version'), current_setting('task29.version'), 'Expected version honored');
select is((public.get_major_detail('29000000-0000-4000-8000-000000000107',current_setting('task29.version')::bigint)->>'notice_code'), 'MSG-01', 'Detail contains admissions disclaimer');
select is((public.get_major_detail('29000000-0000-4000-8000-000000000107',current_setting('task29.version')::bigint)->'major'->>'code'), 'T29_F', 'Detail returns requested major');
select is((jsonb_array_length(public.get_major_detail('29000000-0000-4000-8000-000000000107',current_setting('task29.version')::bigint)->'subject_mappings')), 1, 'Detail excludes inactive mapping');
select is((jsonb_array_length(public.get_major_detail('29000000-0000-4000-8000-000000000107',current_setting('task29.version')::bigint)->'programs')), 3, 'Detail excludes inactive program and school, not filter-limited');
select is((public.get_major_detail('29000000-0000-4000-8000-000000000107',current_setting('task29.version')::bigint)->'programs'->0->'university'->'region'->>'name'), 'Khu vực T29 Nam', 'Detail nested region and stable sorting');
select is(((select string_agg(j->>'id',',' order by n) from jsonb_array_elements((public.get_major_detail('29000000-0000-4000-8000-000000000107',current_setting('task29.version')::bigint))->'programs') with ordinality as rr(j,n))), '29000000-0000-4000-8000-000000000206,29000000-0000-4000-8000-000000000207,29000000-0000-4000-8000-000000000208', 'Programs sorted by year descending and code ascending');
select ok(((public.get_major_detail('29000000-0000-4000-8000-000000000107',current_setting('task29.version')::bigint)->'programs'->0->'admissions'->0) ?& array['id','combinations','method','tuition','tuition_unit','source_url','checked_at']), 'Admission shape preserves source and fields');
select ok((exists (select 1 from jsonb_array_elements(public.get_major_detail('29000000-0000-4000-8000-000000000107',current_setting('task29.version')::bigint)->'programs') p cross join lateral jsonb_array_elements(p->'admissions') a where a->'tuition'='null'::jsonb and a->'tuition_unit'='null'::jsonb)), 'Unknown fee preserved as JSON null');
select throws_ok($$select public.get_major_detail('29000000-0000-4000-8000-000000000110',current_setting('task29.version')::bigint)$$, 'PT404', 'NOT_FOUND', 'Inactive major not found');
select throws_ok($$select public.get_major_detail('29000000-0000-4000-8000-000000000999',current_setting('task29.version')::bigint)$$, 'PT404', 'NOT_FOUND', 'Unknown major not found');
select throws_ok($$select public.get_major_detail('29000000-0000-4000-8000-000000000107',1)$$, 'PT409', 'DATASET_CHANGED', 'Stale detail rejected');
select throws_ok($$select public.get_major_detail('29000000-0000-4000-8000-000000000107',null)$$, 'PT400', 'INVALID_INPUT', 'Null detail version rejected');
select ok((abs(((public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002','29000000-0000-4000-8000-000000000004']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[]))->'results'->0->>'score')::numeric - (250::numeric/3)) < 0.000000001), 'Fractional score stays precise rather than display rounded');
select is((private.current_version()::text), current_setting('task29.version'), 'Read RPCs do not change dataset version');
select set_config('task29.anon_response',(public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[]))::text,true);
select set_config('task29.anon_catalog',public.get_public_catalog()::text,true);
select set_config('task29.anon_detail',(public.get_major_detail('29000000-0000-4000-8000-000000000107',current_setting('task29.version')::bigint))::text,true);
select ok((not has_table_privilege('anon','public.feedback','select')), 'Anon cannot read original feedback');
select ok((not has_table_privilege('anon','public.feedback','insert')), 'Anon cannot insert feedback directly');
select ok((not has_function_privilege('service_role','public.get_public_catalog()','EXECUTE')), 'RPC grants limited to intended client roles');
select lives_ok($$select public.submit_feedback('29000000-0000-4000-8000-000000000401',false,repeat('😀',500))$$,'Public feedback accepts false and 500 Unicode codepoints');
select throws_ok($$select public.submit_feedback('29000000-0000-4000-8000-000000000401',true,null)$$, '23505', null, 'Duplicate feedback session rejected');
select throws_ok($$select public.submit_feedback('29000000-0000-4000-8000-000000000402',true,repeat('x',501))$$, '22023', null, 'Long feedback rejected');
select throws_ok($$select public.submit_feedback(null,true,null)$$, '22023', null, 'Feedback missing session rejected');
select throws_ok($$select public.submit_feedback('29000000-0000-4000-8000-000000000403',null,null)$$, '22023', null, 'Feedback missing helpfulness rejected');
select throws_ok($$select * from public.feedback$$, '42501', null, 'Public raw feedback read denied');
select throws_ok($$select * from public.list_feedback()$$, '42501', null, 'Public feedback list denied');
reset role;
select is(((select count(*)::text from public.feedback)), (current_setting('task29.feedback_count')::int+1)::text, 'Only valid feedback persisted and reads wrote no feedback');
select is(((select char_length(comment) from public.feedback where session_id='29000000-0000-4000-8000-000000000401')), 500, 'Stored full 500 codepoints');
insert into auth.users(id,email) values ('29000000-0000-4000-8000-000000000501','task29-admin@example.test'),('29000000-0000-4000-8000-000000000502','task29-user@example.test');
insert into auth.sessions(id,user_id,not_after) values ('29000000-0000-4000-8000-000000000511','29000000-0000-4000-8000-000000000501',now()+interval '1 hour'),('29000000-0000-4000-8000-000000000512','29000000-0000-4000-8000-000000000502',now()+interval '1 hour');
insert into public.admin_account(user_id) values ('29000000-0000-4000-8000-000000000501');
select set_config('request.jwt.claims','{"sub":"29000000-0000-4000-8000-000000000501","session_id":"29000000-0000-4000-8000-000000000511","role":"authenticated"}',true);
set local role authenticated;

select ok((private.is_admin()), 'Admin fixture really has elevated catalog access');
select is((public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[])), current_setting('task29.anon_response')::jsonb, 'Admin public recommendation equals anon response');
select is((public.get_public_catalog()), current_setting('task29.anon_catalog')::jsonb, 'Admin public catalog equals anon response');
select is((public.get_major_detail('29000000-0000-4000-8000-000000000107',current_setting('task29.version')::bigint)), current_setting('task29.anon_detail')::jsonb, 'Admin public detail equals anon response');
select throws_ok($$select public.get_major_detail('29000000-0000-4000-8000-000000000110',current_setting('task29.version')::bigint)$$, 'PT404', 'NOT_FOUND', 'Inactive major hidden even in Admin public RPC');
reset role;
select set_config('request.jwt.claims','{"sub":"29000000-0000-4000-8000-000000000502","session_id":"29000000-0000-4000-8000-000000000512","role":"authenticated"}',true);
set local role authenticated;
select ok((not private.is_admin()), 'Ordinary authenticated fixture is not Admin');
select is((public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[])), current_setting('task29.anon_response')::jsonb, 'Ordinary user receives same public recommendations');
select throws_ok($$select * from public.feedback$$, '42501', null, 'Ordinary user cannot read feedback');
reset role;
select set_config('request.jwt.claims','{}',true);
update public.major set name='Ngành kiểm thử đổi phiên bản' where id='29000000-0000-4000-8000-000000000101';
set local role anon;
select throws_ok($$select public.recommend_majors(array['29000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000002']::uuid[],array['29000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000012']::uuid[],p_expected_version=>current_setting('task29.version')::bigint)$$, 'PT409', 'DATASET_CHANGED', 'Catalog change invalidates older recommendation');
select throws_ok($$select public.get_major_detail('29000000-0000-4000-8000-000000000107',current_setting('task29.version')::bigint)$$, 'PT409', 'DATASET_CHANGED', 'Catalog change invalidates older detail');
select ok((public.get_public_catalog()->>'dataset_version' <> current_setting('task29.version')), 'New catalog exposes new version');
reset role;
select * from finish();
rollback;
