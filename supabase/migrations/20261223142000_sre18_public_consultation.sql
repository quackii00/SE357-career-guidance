-- Task 29: public consultation RPCs. Additive migration; no personal data writes.
-- API_CONTRACT.md v0.1.0, sections 4.2-4.4. Feedback RPC is already in Task 28.
-- STABLE functions share the calling statement's MVCC snapshot, including version.
-- SECURITY INVOKER preserves existing grants/RLS; explicit active predicates
-- also keep public RPC output identical for an authenticated Admin.

create function public.get_public_catalog()
returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare
  v_version bigint := private.current_version();
begin
  if v_version is null then
    raise exception 'DATASET_NOT_INITIALIZED' using errcode = 'PT500';
  end if;

  return jsonb_build_object(
    'dataset_version', v_version::text,
    'subjects', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'code', s.code, 'name', s.name)
                       order by s.code collate "C", s.id)
      from public.subject s where s.is_active
    ), '[]'::jsonb),
    'interests', coalesce((
      select jsonb_agg(jsonb_build_object('id', i.id, 'code', i.code, 'name', i.name)
                       order by i.code collate "C", i.id)
      from public.interest i where i.is_active
    ), '[]'::jsonb),
    'regions', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name)
                       order by r.name, r.id)
      from public.region r
    ), '[]'::jsonb)
  );
end;
$$;

create function public.recommend_majors(
  p_subject_ids uuid[],
  p_interest_ids uuid[],
  p_region_id uuid default null,
  p_tuition_min numeric default null,
  p_tuition_max numeric default null,
  p_expected_version bigint default null
)
returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare
  v_version bigint := private.current_version();
  v_subject_count integer := cardinality(p_subject_ids);
  v_interest_count integer := cardinality(p_interest_ids);
  v_denominator numeric;
  v_has_filter boolean := p_region_id is not null or p_tuition_min is not null or p_tuition_max is not null;
  v_has_tuition_filter boolean := p_tuition_min is not null or p_tuition_max is not null;
  v_response jsonb;
begin
  if v_version is null then
    raise exception 'DATASET_NOT_INITIALIZED' using errcode = 'PT500';
  end if;
  -- A stale request must not return results labelled with the old version.
  if p_expected_version is not null and p_expected_version <> v_version then
    raise exception 'DATASET_CHANGED' using errcode = 'PT409';
  end if;

  -- Check shape, nonempty, nulls, duplicates and all active references.
  -- The submitted denominator must never be silently changed.
  if coalesce(v_subject_count, 0) = 0 or coalesce(v_interest_count, 0) = 0
     or array_ndims(p_subject_ids) <> 1 or array_ndims(p_interest_ids) <> 1 then
    raise exception 'INVALID_CRITERIA' using errcode = 'PT400';
  end if;
  if (select count(distinct x.id) from unnest(p_subject_ids) as x(id)) <> v_subject_count
     or (select count(distinct x.id) from unnest(p_interest_ids) as x(id)) <> v_interest_count
     or (select count(*) from public.subject s
         where s.is_active and s.id = any(p_subject_ids)) <> v_subject_count
     or (select count(*) from public.interest i
         where i.is_active and i.id = any(p_interest_ids)) <> v_interest_count then
    raise exception 'INVALID_CRITERIA' using errcode = 'PT400';
  end if;

  if (p_region_id is not null and not exists (
       select 1 from public.region r where r.id = p_region_id
     ))
     or (p_tuition_min is not null and
         (p_tuition_min::text in ('NaN','Infinity','-Infinity') or p_tuition_min < 0))
     or (p_tuition_max is not null and
         (p_tuition_max::text in ('NaN','Infinity','-Infinity') or p_tuition_max < 0))
     or (p_tuition_min is not null and p_tuition_max is not null and p_tuition_min > p_tuition_max) then
    raise exception 'INVALID_FILTER' using errcode = 'PT400';
  end if;

  v_denominator := v_subject_count::numeric * v_interest_count::numeric;

  with subject_matches as (
    select ms.major_id,
           count(*) as mapping_count,
           count(*) filter (where s.id = any(p_subject_ids)) as matched_count,
           coalesce(jsonb_agg(jsonb_build_object(
             'id', s.id, 'code', s.code, 'name', s.name,
             'rationale', ms.rationale, 'source_url', ms.source_url, 'checked_at', ms.checked_at
           ) order by s.code collate "C", s.id) filter (where s.id = any(p_subject_ids)), '[]'::jsonb) as matched
    from public.major_subject ms
    join public.subject s on s.id = ms.subject_id and s.is_active
    where ms.is_active
    group by ms.major_id
  ), interest_matches as (
    select mi.major_id,
           count(*) as mapping_count,
           count(*) filter (where i.id = any(p_interest_ids)) as matched_count,
           coalesce(jsonb_agg(jsonb_build_object(
             'id', i.id, 'code', i.code, 'name', i.name,
             'rationale', mi.rationale, 'source_url', mi.source_url, 'checked_at', mi.checked_at
           ) order by i.code collate "C", i.id) filter (where i.id = any(p_interest_ids)), '[]'::jsonb) as matched
    from public.major_interest mi
    join public.interest i on i.id = mi.interest_id and i.is_active
    where mi.is_active
    group by mi.major_id
  ), scored as (
    select m.id, m.code, m.name,
           sm.matched_count as matched_subject_count, im.matched_count as matched_interest_count,
           sm.matched as matched_subjects, im.matched as matched_interests,
           sm.matched_count::numeric * v_interest_count
             + im.matched_count::numeric * v_subject_count as score_numerator
    from public.major m
    join subject_matches sm on sm.major_id = m.id and sm.mapping_count > 0
    join interest_matches im on im.major_id = m.id and im.mapping_count > 0
    where m.is_active
  ), eligible as (
    -- P = 50 * numerator / denominator; compare exact integers first.
    -- This also guarantees exact tie ordering without rounded scores.
    select * from scored where score_numerator >= v_denominator
  ), matching_programs as (
    select p.major_id, p.id, p.year, p.code
    from public.program p
    join eligible e on e.id = p.major_id
    join public.university u on u.id = p.university_id and u.is_active
    where p.is_active
      and (p_region_id is null or u.region_id = p_region_id)
      and (not v_has_tuition_filter or exists (
        select 1 from public.admission_info a
        where a.program_id = p.id and a.tuition is not null and a.tuition_unit = 'VND/năm'
          and a.tuition::text not in ('NaN','Infinity','-Infinity')
          and (p_tuition_min is null or a.tuition >= p_tuition_min)
          and (p_tuition_max is null or a.tuition <= p_tuition_max)
      ))
  ), programs_by_major as (
    select p.major_id, jsonb_agg(p.id order by p.year desc, p.code collate "C", p.id) as ids
    from matching_programs p group by p.major_id
  ), filtered as (
    select e.*, coalesce(p.ids, '[]'::jsonb) as program_ids
    from eligible e
    left join programs_by_major p on p.major_id = e.id
    where not v_has_filter or p.major_id is not null
  ), top_results as (
    select * from filtered
    order by score_numerator desc, matched_subject_count desc, code collate "C", id
    limit 5
  ), counts as (
    select (select count(*) from eligible) as eligible_count,
           (select count(*) from filtered) as filtered_count
  )
  select jsonb_build_object(
    'dataset_version', v_version::text, 'threshold', 50, 'limit', 5,
    'eligible_count', c.eligible_count, 'filtered_count', c.filtered_count,
    'empty_reason', case when c.eligible_count = 0 then 'NO_ELIGIBLE_MAJOR'
                         when c.filtered_count = 0 then 'FILTERS_NO_MATCH'
                         else null end,
    'results', coalesce((
      select jsonb_agg(jsonb_build_object(
        'major', jsonb_build_object('id', t.id, 'code', t.code, 'name', t.name),
        'score', 50 * t.score_numerator / v_denominator,
        'matched_subject_count', t.matched_subject_count,
        'selected_subject_count', v_subject_count,
        'matched_interest_count', t.matched_interest_count,
        'selected_interest_count', v_interest_count,
        'matched_subjects', t.matched_subjects,
        'matched_interests', t.matched_interests,
        'program_ids', t.program_ids
      ) order by t.score_numerator desc, t.matched_subject_count desc, t.code collate "C", t.id)
      from top_results t
    ), '[]'::jsonb)
  ) into v_response
  from counts c;

  return v_response;
end;
$$;

create function public.get_major_detail(
  p_major_id uuid,
  p_expected_version bigint
)
returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare
  v_version bigint := private.current_version();
  v_response jsonb;
begin
  if v_version is null then
    raise exception 'DATASET_NOT_INITIALIZED' using errcode = 'PT500';
  end if;
  if p_major_id is null or p_expected_version is null then
    raise exception 'INVALID_INPUT' using errcode = 'PT400';
  end if;
  if p_expected_version <> v_version then
    raise exception 'DATASET_CHANGED' using errcode = 'PT409';
  end if;

  select jsonb_build_object(
    'dataset_version', v_version::text,
    'major', jsonb_build_object(
      'id', m.id, 'code', m.code, 'name', m.name, 'description', m.description,
      'careers', m.careers, 'source_url', m.source_url, 'checked_at', m.checked_at
    ),
    'subject_mappings', coalesce((
      select jsonb_agg(jsonb_build_object(
        'subject', jsonb_build_object('id', s.id, 'code', s.code, 'name', s.name),
        'rationale', ms.rationale, 'source_url', ms.source_url, 'checked_at', ms.checked_at
      ) order by s.code collate "C", s.id)
      from public.major_subject ms
      join public.subject s on s.id = ms.subject_id and s.is_active
      where ms.major_id = m.id and ms.is_active
    ), '[]'::jsonb),
    'interest_mappings', coalesce((
      select jsonb_agg(jsonb_build_object(
        'interest', jsonb_build_object('id', i.id, 'code', i.code, 'name', i.name),
        'rationale', mi.rationale, 'source_url', mi.source_url, 'checked_at', mi.checked_at
      ) order by i.code collate "C", i.id)
      from public.major_interest mi
      join public.interest i on i.id = mi.interest_id and i.is_active
      where mi.major_id = m.id and mi.is_active
    ), '[]'::jsonb),
    'programs', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'code', p.code, 'year', p.year,
        'university', jsonb_build_object(
          'id', u.id, 'code', u.code, 'name', u.name, 'address', u.address,
          'website', u.website, 'region', jsonb_build_object('id', r.id, 'name', r.name)
        ),
        'admissions', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', a.id, 'combinations', a.combinations, 'method', a.method,
            'tuition', a.tuition, 'tuition_unit', a.tuition_unit,
            'source_url', a.source_url, 'checked_at', a.checked_at
          ) order by a.checked_at desc, a.id)
          from public.admission_info a where a.program_id = p.id
        ), '[]'::jsonb)
      ) order by p.year desc, p.code collate "C", p.id)
      from public.program p
      join public.university u on u.id = p.university_id and u.is_active
      join public.region r on r.id = u.region_id
      where p.major_id = m.id and p.is_active
    ), '[]'::jsonb),
    'notice_code', 'MSG-01'
  ) into v_response
  from public.major m
  where m.id = p_major_id and m.is_active;

  if not found then
    raise exception 'NOT_FOUND' using errcode = 'PT404';
  end if;
  return v_response;
end;
$$;

revoke all on function public.get_public_catalog() from public, anon, authenticated, service_role;
revoke all on function public.recommend_majors(uuid[],uuid[],uuid,numeric,numeric,bigint) from public, anon, authenticated, service_role;
revoke all on function public.get_major_detail(uuid,bigint) from public, anon, authenticated, service_role;
grant execute on function public.get_public_catalog() to anon, authenticated;
grant execute on function public.recommend_majors(uuid[],uuid[],uuid,numeric,numeric,bigint) to anon, authenticated;
grant execute on function public.get_major_detail(uuid,bigint) to anon, authenticated;
