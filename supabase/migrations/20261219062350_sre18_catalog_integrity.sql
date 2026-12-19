-- Serialize catalog writes before row locks, including changes to referenced parents.
create function private.lock_catalog_writes()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(181828);
  return null;
end;
$$;
revoke all on function private.lock_catalog_writes() from public, anon, authenticated;

create function private.validate_catalog_row()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  payload jsonb := to_jsonb(new);
  field text;
  normalized text[];
begin
  if tg_op = 'UPDATE' then
    if payload ? 'id' then
      if new.id is distinct from old.id then
        raise exception 'IMMUTABLE_KEY' using errcode = '22023';
      end if;
    end if;
  end if;

  foreach field in array array[
    'code', 'name', 'description', 'careers', 'address',
    'website', 'rationale', 'source_url', 'method', 'tuition_unit'
  ] loop
    if payload ? field and payload ->> field is not null then
      payload := jsonb_set(payload, array[field], to_jsonb(btrim(payload ->> field)));
    end if;
  end loop;
  if payload ? 'code' then
    payload := jsonb_set(payload, '{code}', to_jsonb(upper(payload ->> 'code')));
  end if;

  foreach field in array array['website', 'source_url'] loop
    if payload ? field and coalesce(payload ->> field, '') !~* '^https?://[[:alnum:]][^[:space:]/?#]*([/?#][^[:space:]]*)?$' then
      raise exception 'INVALID_URL' using errcode = '22023';
    end if;
  end loop;
  new := jsonb_populate_record(new, payload);

  if tg_table_name = 'program' then
    if new.is_active then
      if not exists (select 1 from public.major where id = new.major_id and is_active)
         or not exists (select 1 from public.university where id = new.university_id and is_active) then
        raise exception 'INACTIVE_OR_MISSING_REFERENCE' using errcode = '23503';
      end if;
    end if;
  elsif tg_table_name in ('major_subject', 'major_interest') then
    if tg_op = 'UPDATE' then
      if new.major_id is distinct from old.major_id then
        raise exception 'IMMUTABLE_KEY' using errcode = '22023';
      end if;
      if tg_table_name = 'major_subject' then
        if new.subject_id is distinct from old.subject_id then
          raise exception 'IMMUTABLE_KEY' using errcode = '22023';
        end if;
      elsif new.interest_id is distinct from old.interest_id then
        raise exception 'IMMUTABLE_KEY' using errcode = '22023';
      end if;
    end if;
    if new.is_active then
      if not exists (select 1 from public.major where id = new.major_id and is_active) then
        raise exception 'INACTIVE_OR_MISSING_REFERENCE' using errcode = '23503';
      end if;
      if tg_table_name = 'major_subject' then
        if not exists (select 1 from public.subject where id = new.subject_id and is_active) then
          raise exception 'INACTIVE_OR_MISSING_REFERENCE' using errcode = '23503';
        end if;
      elsif not exists (select 1 from public.interest where id = new.interest_id and is_active) then
        raise exception 'INACTIVE_OR_MISSING_REFERENCE' using errcode = '23503';
      end if;
    end if;
  elsif tg_table_name = 'admission_info' then
    if new.combinations is not null then
      select array_agg(upper(btrim(item))) into normalized from unnest(new.combinations) item;
      if cardinality(new.combinations) = 0
         or exists (select 1 from unnest(normalized) item where item is null or item = '')
         or cardinality(normalized) <> (select count(distinct item) from unnest(normalized) item) then
        raise exception 'INVALID_COMBINATIONS' using errcode = '22023';
      end if;
      new.combinations := normalized;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.validate_catalog_row() from public, anon, authenticated;

do $$
declare
  relation text;
begin
  foreach relation in array array[
    'region', 'major', 'university', 'subject', 'interest',
    'program', 'admission_info', 'major_subject', 'major_interest'
  ] loop
    execute format(
      'create trigger catalog_write_lock before insert or update on public.%I for each statement execute function private.lock_catalog_writes()',
      relation
    );
    execute format(
      'create trigger a_validate_catalog before insert or update on public.%I for each row execute function private.validate_catalog_row()',
      relation
    );
  end loop;
end;
$$;

create trigger bump_version before insert or update on public.region
for each row execute function private.bump_version();

create unique index major_code_normalized_uq on public.major (upper(btrim(code)));
create unique index university_code_normalized_uq on public.university (upper(btrim(code)));
create unique index subject_code_normalized_uq on public.subject (upper(btrim(code)));
create unique index interest_code_normalized_uq on public.interest (upper(btrim(code)));
create unique index program_code_normalized_uq
on public.program (university_id, major_id, upper(btrim(code)), year);

-- Only application-editable columns can be written through the Data API.
revoke insert, update on public.major, public.university, public.subject,
  public.interest, public.major_subject, public.major_interest,
  public.program, public.admission_info from authenticated;

grant insert (code, name, description, careers, source_url, checked_at, is_active),
      update (code, name, description, careers, source_url, checked_at, is_active)
on public.major to authenticated;
grant insert (code, name, address, region_id, website, is_active),
      update (code, name, address, region_id, website, is_active)
on public.university to authenticated;
grant insert (code, name, is_active), update (code, name, is_active)
on public.subject, public.interest to authenticated;
grant insert (major_id, subject_id, rationale, source_url, checked_at, is_active),
      update (rationale, source_url, checked_at, is_active)
on public.major_subject to authenticated;
grant insert (major_id, interest_id, rationale, source_url, checked_at, is_active),
      update (rationale, source_url, checked_at, is_active)
on public.major_interest to authenticated;

-- Provisioning is a trusted server operation, separate from normal Admin CRUD.
grant select, insert, update on public.admin_account to service_role;
create unique index admin_account_single_active_uq
on public.admin_account ((true)) where is_active;

create or replace function private.list_feedback(
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_is_helpful boolean default null
) returns table(feedback_id uuid, is_helpful boolean, created_at timestamptz, comment text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  if p_from is not null and p_to is not null and p_from >= p_to then
    raise exception 'INVALID_INPUT' using errcode = 'PT400';
  end if;
  return query
  select f.feedback_id, f.is_helpful, f.created_at, null::text
  from public.feedback f
  where f.created_at > transaction_timestamp() - interval '90 days'
    and (p_from is null or f.created_at >= p_from)
    and (p_to is null or f.created_at < p_to)
    and (p_is_helpful is null or f.is_helpful = p_is_helpful)
  order by f.created_at desc, f.feedback_id desc;
end;
$$;
