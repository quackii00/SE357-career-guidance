-- LOCAL DEMO DATA ONLY. These records are not verified admissions information.
-- DEMO codes, example.org sources and [DEMO] names distinguish them from real data.
-- Apply to a disposable/local database; hosted migrations do not run this file.
begin;

create temporary table demo_major_seed (
  code text, name text, subject_codes text[], interest_codes text[], position integer
) on commit drop;

insert into demo_major_seed values
  ('DEMO01', 'Công nghệ thông tin', array['TOAN','TIN'], array['TECH','ENGINEERING'], 1),
  ('DEMO02', 'Khoa học máy tính', array['TOAN','TIN'], array['SCIENCE','TECH'], 2),
  ('DEMO03', 'Kỹ thuật phần mềm', array['TOAN','TIN'], array['TECH','ENGINEERING'], 3),
  ('DEMO04', 'Khoa học dữ liệu', array['TOAN','TIN'], array['SCIENCE','TECH'], 4),
  ('DEMO05', 'Kỹ thuật điện', array['LY','TOAN'], array['ENGINEERING','TECH'], 5),
  ('DEMO06', 'Kỹ thuật cơ khí', array['CN','LY'], array['ENGINEERING','TECH'], 6),
  ('DEMO07', 'Quản trị kinh doanh', array['GDKTPL','TOAN'], array['BUSINESS','SOCIAL'], 7),
  ('DEMO08', 'Marketing', array['VAN','GDKTPL'], array['BUSINESS','ART'], 8),
  ('DEMO09', 'Kế toán', array['TOAN','GDKTPL'], array['BUSINESS'], 9),
  ('DEMO10', 'Tài chính ngân hàng', array['TOAN','GDKTPL'], array['BUSINESS'], 10),
  ('DEMO11', 'Ngôn ngữ Anh', array['ANH','VAN'], array['LANGUAGE'], 11),
  ('DEMO12', 'Báo chí', array['VAN','SU'], array['SOCIAL','ART'], 12),
  ('DEMO13', 'Thiết kế đồ họa', array['TIN','VAN'], array['ART','TECH'], 13),
  ('DEMO14', 'Giáo dục tiểu học', array['VAN','TOAN'], array['EDUCATION','SOCIAL'], 14),
  ('DEMO15', 'Y khoa', array['SINH','HOA'], array['HEALTH','SCIENCE'], 15),
  ('DEMO16', 'Dược học', array['HOA','SINH'], array['HEALTH','SCIENCE'], 16),
  ('DEMO17', 'Công nghệ sinh học', array['SINH','HOA'], array['SCIENCE','ENVIRONMENT'], 17),
  ('DEMO18', 'Khoa học môi trường', array['DIA','SINH'], array['ENVIRONMENT','SCIENCE'], 18),
  ('DEMO19', 'Du lịch và lữ hành', array['DIA','ANH'], array['BUSINESS','LANGUAGE'], 19),
  ('DEMO20', 'Luật', array['GDKTPL','VAN'], array['SOCIAL'], 20);

insert into public.major(code, name, description, careers, source_url, checked_at)
select d.code, '[DEMO] ' || d.name,
       'Dữ liệu minh họa cho kiểm thử: ' || d.name || '. Không dùng để tư vấn thực tế.',
       'Định hướng nghề nghiệp minh họa, chưa được thẩm định.',
       'https://example.org/laban-demo/majors/' || lower(d.code), date '2026-12-19'
from demo_major_seed d
where not exists (select 1 from public.major m where m.code = d.code);

insert into public.university(code, name, address, region_id, website)
select d.code, '[DEMO] Trường minh họa ' || r.name,
       '[DEMO] Địa chỉ kiểm thử, không phải cơ sở đào tạo thực tế', r.id,
       'https://example.org/laban-demo/universities/' || lower(d.code)
from (values ('DEMO_BAC','Miền Bắc'), ('DEMO_TRUNG','Miền Trung'), ('DEMO_NAM','Miền Nam')) d(code, region)
join public.region r on r.name = d.region
where not exists (select 1 from public.university u where u.code = d.code);

insert into public.program(major_id, university_id, code, year)
select m.id, u.id, 'CT-' || d.code, 2026
from demo_major_seed d
join public.major m on m.code = d.code
join public.university u on u.code = case d.position % 3
  when 0 then 'DEMO_BAC' when 1 then 'DEMO_TRUNG' else 'DEMO_NAM' end
where not exists (
  select 1 from public.program p
  where p.major_id = m.id and p.university_id = u.id and p.code = 'CT-' || d.code and p.year = 2026
);

insert into public.admission_info(program_id, combinations, method, tuition, tuition_unit, source_url, checked_at)
select p.id,
       case when d.position % 4 = 0 then null else array['A00','D01'] end,
       case when d.position % 4 = 0 then null else '[DEMO] Phương thức xét tuyển minh họa' end,
       case when d.position % 5 = 0 then null else (16000000 + d.position * 1000000)::numeric end,
       case when d.position % 5 = 0 then null else 'VND/năm' end,
       'https://example.org/laban-demo/admissions/' || lower(d.code), date '2026-12-19'
from demo_major_seed d
join public.major m on m.code = d.code
join public.program p on p.major_id = m.id and p.code = 'CT-' || d.code and p.year = 2026
where not exists (
  select 1 from public.admission_info a
  where a.program_id = p.id and a.source_url = 'https://example.org/laban-demo/admissions/' || lower(d.code)
);

insert into public.major_subject(major_id, subject_id, rationale, source_url, checked_at, version)
select m.id, s.id,
       '[DEMO] Ánh xạ ' || s.name || ' → ' || d.name || ' chỉ dùng kiểm thử thuật toán; chưa được thẩm định.',
       'https://example.org/laban-demo/mappings/' || lower(d.code), date '2026-12-19',
       private.current_version()
from demo_major_seed d
join public.major m on m.code = d.code
join public.subject s on s.code = any(d.subject_codes)
where not exists (select 1 from public.major_subject x where x.major_id = m.id and x.subject_id = s.id);

insert into public.major_interest(major_id, interest_id, rationale, source_url, checked_at, version)
select m.id, i.id,
       '[DEMO] Ánh xạ ' || i.name || ' → ' || d.name || ' chỉ dùng kiểm thử thuật toán; chưa được thẩm định.',
       'https://example.org/laban-demo/mappings/' || lower(d.code), date '2026-12-19',
       private.current_version()
from demo_major_seed d
join public.major m on m.code = d.code
join public.interest i on i.code = any(d.interest_codes)
where not exists (select 1 from public.major_interest x where x.major_id = m.id and x.interest_id = i.id);

commit;
