-- Task 33: Admin RPCs (save_program, get_dashboard)

create or replace function private.save_program(
  p_program jsonb,
  p_admissions jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prog_keys text[];
  v_adm_keys text[];
  v_prog_id uuid;
  v_major_id uuid;
  v_university_id uuid;
  v_code text;
  v_year integer;
  v_is_active boolean;
  v_program_row public.program%rowtype;
  v_adm jsonb;
  v_adm_id uuid;
  v_seen_adm_ids uuid[] := '{}'::uuid[];
  v_combinations text[];
  v_method text;
  v_tuition numeric(14,2);
  v_tuition_raw numeric;
  v_tuition_unit text;
  v_source_url text;
  v_checked_at date;
  v_adm_row public.admission_info%rowtype;
  v_admissions_out jsonb := '[]'::jsonb;
  v_version text;
begin
  if not private.is_admin() then
    raise exception 'Forbidden' using errcode = '42501';
  end if;

  if p_program is null or jsonb_typeof(p_program) <> 'object' then
    raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
  end if;

  if p_admissions is null or jsonb_typeof(p_admissions) <> 'array' then
    raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
  end if;

  select array_agg(k) into v_prog_keys from jsonb_object_keys(p_program) as k;
  if v_prog_keys is not null and not (v_prog_keys <@ array['id', 'major_id', 'university_id', 'code', 'year', 'is_active']) then
    raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
  end if;

  if not (p_program ? 'major_id' and p_program ? 'university_id' and p_program ? 'code' and p_program ? 'year' and p_program ? 'is_active') then
    raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
  end if;

  if jsonb_typeof(p_program->'major_id') <> 'string' or jsonb_typeof(p_program->'university_id') <> 'string' then
    raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
  end if;

  v_major_id := (p_program->>'major_id')::uuid;
  v_university_id := (p_program->>'university_id')::uuid;

  if jsonb_typeof(p_program->'code') <> 'string' then
    raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
  end if;
  v_code := upper(btrim(p_program->>'code'));
  if v_code = '' or char_length(v_code) > 50 then
    raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
  end if;

  if jsonb_typeof(p_program->'year') <> 'number' then
    raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
  end if;
  if (p_program->>'year')::numeric <> trunc((p_program->>'year')::numeric) then
    raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
  end if;
  v_year := (p_program->>'year')::integer;
  if v_year < 1900 or v_year > 9999 then
    raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
  end if;

  if jsonb_typeof(p_program->'is_active') <> 'boolean' then
    raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
  end if;
  v_is_active := (p_program->>'is_active')::boolean;

  if p_program ? 'id' and jsonb_typeof(p_program->'id') <> 'null' then
    if jsonb_typeof(p_program->'id') <> 'string' then
      raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
    end if;
    v_prog_id := (p_program->>'id')::uuid;

    update public.program
    set major_id = v_major_id,
        university_id = v_university_id,
        code = v_code,
        year = v_year::smallint,
        is_active = v_is_active
    where id = v_prog_id
    returning * into v_program_row;

    if not found then
      raise exception 'NOT_FOUND' using errcode = 'PT404';
    end if;
  else
    insert into public.program (major_id, university_id, code, year, is_active)
    values (v_major_id, v_university_id, v_code, v_year::smallint, v_is_active)
    returning * into v_program_row;
  end if;

  for v_adm in select value from jsonb_array_elements(p_admissions)
  loop
    if jsonb_typeof(v_adm) <> 'object' then
      raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
    end if;

    select array_agg(k) into v_adm_keys from jsonb_object_keys(v_adm) as k;
    if v_adm_keys is not null and not (v_adm_keys <@ array['id', 'combinations', 'method', 'tuition', 'tuition_unit', 'source_url', 'checked_at']) then
      raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
    end if;

    if not (v_adm ? 'source_url' and v_adm ? 'checked_at') then
      raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
    end if;

    if jsonb_typeof(v_adm->'source_url') <> 'string' or jsonb_typeof(v_adm->'checked_at') <> 'string' then
      raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
    end if;
    v_source_url := btrim(v_adm->>'source_url');
    v_checked_at := (v_adm->>'checked_at')::date;

    if not (v_adm ? 'combinations') or jsonb_typeof(v_adm->'combinations') = 'null' then
      v_combinations := null;
    elsif jsonb_typeof(v_adm->'combinations') = 'array' then
      if jsonb_array_length(v_adm->'combinations') = 0 then
        raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
      end if;
      if exists (
        select 1 from jsonb_array_elements(v_adm->'combinations') as elem
        where jsonb_typeof(elem) <> 'string' or btrim(elem #>> '{}') = ''
      ) then
        raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
      end if;
      select array_agg(btrim(elem #>> '{}')) into v_combinations
      from jsonb_array_elements(v_adm->'combinations') as elem;
      if (select count(distinct x) from unnest(v_combinations) as x) <> array_length(v_combinations, 1) then
        raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
      end if;
    else
      raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
    end if;

    if not (v_adm ? 'method') or jsonb_typeof(v_adm->'method') = 'null' then
      v_method := null;
    elsif jsonb_typeof(v_adm->'method') = 'string' then
      v_method := btrim(v_adm->>'method');
      if v_method = '' then
        raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
      end if;
    else
      raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
    end if;

    if not (v_adm ? 'tuition') or jsonb_typeof(v_adm->'tuition') = 'null' then
      v_tuition := null;
    elsif jsonb_typeof(v_adm->'tuition') = 'number' then
      v_tuition_raw := (v_adm->>'tuition')::numeric;
      if v_tuition_raw < 0 or v_tuition_raw > 999999999999.99 or v_tuition_raw <> round(v_tuition_raw, 2) then
        raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
      end if;
      v_tuition := v_tuition_raw::numeric(14,2);
    else
      raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
    end if;

    if not (v_adm ? 'tuition_unit') or jsonb_typeof(v_adm->'tuition_unit') = 'null' then
      v_tuition_unit := null;
    elsif jsonb_typeof(v_adm->'tuition_unit') = 'string' then
      v_tuition_unit := btrim(v_adm->>'tuition_unit');
      if v_tuition_unit = '' then
        raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
      end if;
    else
      raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
    end if;

    if (v_tuition is null) <> (v_tuition_unit is null) then
      raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
    end if;

    if v_adm ? 'id' and jsonb_typeof(v_adm->'id') <> 'null' then
      if jsonb_typeof(v_adm->'id') <> 'string' then
        raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
      end if;
      v_adm_id := (v_adm->>'id')::uuid;
      if v_adm_id = any(v_seen_adm_ids) then
        raise exception 'INVALID_CATALOG_DATA' using errcode = 'PT400';
      end if;
      v_seen_adm_ids := array_append(v_seen_adm_ids, v_adm_id);

      update public.admission_info
      set combinations = v_combinations,
          method = v_method,
          tuition = v_tuition,
          tuition_unit = v_tuition_unit,
          source_url = v_source_url,
          checked_at = v_checked_at
      where id = v_adm_id
        and program_id = v_program_row.id
      returning * into v_adm_row;

      if not found then
        raise exception 'NOT_FOUND' using errcode = 'PT404';
      end if;
    else
      insert into public.admission_info (
        program_id, combinations, method, tuition, tuition_unit, source_url, checked_at
      ) values (
        v_program_row.id, v_combinations, v_method, v_tuition, v_tuition_unit, v_source_url, v_checked_at
      )
      returning * into v_adm_row;
    end if;

    v_admissions_out := v_admissions_out || jsonb_build_array(
      jsonb_build_object(
        'id', v_adm_row.id,
        'program_id', v_adm_row.program_id,
        'combinations', to_jsonb(v_adm_row.combinations),
        'method', v_adm_row.method,
        'tuition', v_adm_row.tuition,
        'tuition_unit', v_adm_row.tuition_unit,
        'source_url', v_adm_row.source_url,
        'checked_at', v_adm_row.checked_at
      )
    );
  end loop;

  v_version := coalesce(private.current_version(), 1)::text;

  return jsonb_build_object(
    'dataset_version', v_version,
    'program', jsonb_build_object(
      'id', v_program_row.id,
      'major_id', v_program_row.major_id,
      'university_id', v_program_row.university_id,
      'code', v_program_row.code,
      'year', v_program_row.year,
      'is_active', v_program_row.is_active
    ),
    'admissions', v_admissions_out
  );
end;
$$;

create or replace function public.save_program(
  p_program jsonb,
  p_admissions jsonb default '[]'::jsonb
)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.save_program(p_program, p_admissions);
$$;

revoke all on function private.save_program(jsonb, jsonb) from public;
grant execute on function private.save_program(jsonb, jsonb) to authenticated;
revoke all on function public.save_program(jsonb, jsonb) from public;
grant execute on function public.save_program(jsonb, jsonb) to authenticated;

create or replace function private.get_dashboard(
  p_from timestamptz default null,
  p_to timestamptz default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_as_of timestamptz := transaction_timestamp();
  v_version text;
  v_active_majors integer;
  v_active_universities integer;
  v_ready_majors integer;
  v_missing_majors jsonb;
  v_coverage_percent numeric;
  v_helpful integer;
  v_not_helpful integer;
  v_total integer;
  v_helpful_percent numeric;
begin
  if not private.is_admin() then
    raise exception 'Forbidden' using errcode = '42501';
  end if;

  if p_from is not null and p_to is not null and p_from >= p_to then
    raise exception 'INVALID_FILTER' using errcode = 'PT400';
  end if;

  v_version := coalesce(private.current_version(), 1)::text;

  select count(*)::integer into v_active_universities
  from public.university u
  where u.is_active;

  with major_status as (
    select
      m.id,
      m.code,
      m.name,
      exists (
        select 1
        from public.major_subject ms
        join public.subject s on s.id = ms.subject_id
        where ms.major_id = m.id
          and ms.is_active
          and s.is_active
      ) as has_subject,
      exists (
        select 1
        from public.major_interest mi
        join public.interest i on i.id = mi.interest_id
        where mi.major_id = m.id
          and mi.is_active
          and i.is_active
      ) as has_interest
    from public.major m
    where m.is_active
  )
  select
    count(*)::integer,
    count(*) filter (where has_subject and has_interest)::integer,
    coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', id,
          'code', code,
          'name', name,
          'missing_subject', not has_subject,
          'missing_interest', not has_interest
        )
        order by code asc, id asc
      ) filter (where not (has_subject and has_interest)),
      '[]'::jsonb
    )
  into v_active_majors, v_ready_majors, v_missing_majors
  from major_status;

  if v_active_majors = 0 then
    v_coverage_percent := null;
  else
    v_coverage_percent := (v_ready_majors::numeric / v_active_majors::numeric) * 100;
  end if;

  select
    count(*) filter (where f.is_helpful = true)::integer,
    count(*) filter (where f.is_helpful = false)::integer
  into v_helpful, v_not_helpful
  from public.feedback f
  where f.created_at > v_as_of - interval '90 days'
    and (p_from is null or f.created_at >= p_from)
    and (p_to is null or f.created_at < p_to);

  v_total := v_helpful + v_not_helpful;
  if v_total = 0 then
    v_helpful_percent := null;
  else
    v_helpful_percent := (v_helpful::numeric / v_total::numeric) * 100;
  end if;

  return jsonb_build_object(
    'dataset_version', v_version,
    'as_of', v_as_of,
    'catalog', jsonb_build_object(
      'active_majors', v_active_majors,
      'active_universities', v_active_universities,
      'ready_majors', v_ready_majors,
      'missing_mapping_majors', v_missing_majors,
      'coverage_percent', v_coverage_percent
    ),
    'feedback', jsonb_build_object(
      'from', p_from,
      'to', p_to,
      'total', v_total,
      'helpful', v_helpful,
      'not_helpful', v_not_helpful,
      'helpful_percent', v_helpful_percent
    )
  );
end;
$$;

create or replace function public.get_dashboard(
  p_from timestamptz default null,
  p_to timestamptz default null
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select private.get_dashboard(p_from, p_to);
$$;

revoke all on function private.get_dashboard(timestamptz, timestamptz) from public;
grant execute on function private.get_dashboard(timestamptz, timestamptz) to authenticated;
revoke all on function public.get_dashboard(timestamptz, timestamptz) from public;
grant execute on function public.get_dashboard(timestamptz, timestamptz) to authenticated;
