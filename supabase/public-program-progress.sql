begin;

-- Return only the fields and aggregates used by the internal read-only monitor.
-- Run as the owner of public.programs so the function can read across owners.
create or replace function public.get_internal_program_progress(access_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if access_code is null or length(access_code) > 128
    or sha256(convert_to(access_code, 'UTF8')) <>
      decode('86495448c162b670316f8baf86af24c1bddf279c1f74ef0461abeca2e7621cf6', 'hex')
  then
    raise exception using errcode = '42501', message = 'Invalid monitor access code';
  end if;

  return (
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'name', p.payload->>'name',
        'date', coalesce(p.payload->>'date', ''),
        'endDate', coalesce(p.payload->>'endDate', ''),
        'status', case
          when p.payload->>'status' in ('Not Started', 'In Progress', 'Completed')
            then p.payload->>'status'
          else 'Not Started'
        end,
        'category', case when p.payload->>'category' in ('Online', 'Onsite') then ''
                         else coalesce(p.payload->>'category', '') end,
        'format', case
          when p.payload->>'format' in ('Online', 'Onsite') then p.payload->>'format'
          when p.payload->>'format' is null and p.payload->>'category' in ('Online', 'Onsite')
            then p.payload->>'category'
          else ''
        end,
        'budget', case when jsonb_typeof(p.payload->'budget') = 'number'
                       then p.payload->'budget' else null end,
        'location', coalesce(p.payload->>'location', ''),
        'checklist', totals.checklist,
        'logisticsProgress', coalesce(totals.logistics_progress, 0),
        'preparationProgress', coalesce(totals.preparation_progress, 0)
      )
      order by nullif(p.payload->>'date', '') nulls last,
        p.payload->>'name', p.id, p.user_id
    ),
    '[]'::jsonb
  )
  from public.programs as p
  cross join lateral (
    select
      checklist,
      case when logistics = 100 then 100 else least(99, round(coalesce(logistics, 0))) end
        as logistics_progress,
      case when preparation = 100 then 100 else least(99, round(coalesce(preparation, 0))) end
        as preparation_progress
    from (
      select
        avg(progress) filter (where category = 'Logistics Box') as logistics,
        avg(progress) filter (where category = 'Program Preparation') as preparation,
        coalesce(
          jsonb_agg(jsonb_build_object(
            'name', name, 'category', category, 'quantity', quantity, 'progress', progress
          ) order by position) filter (where name is not null),
          '[]'::jsonb
        ) as checklist
      from (
        select
          case when jsonb_typeof(item->'name') = 'string' then item->>'name' end as name,
          case when jsonb_typeof(item->'qty') = 'number' then item->'qty' end as quantity,
          position,
          coalesce(item->>'category', 'Program Preparation') as category,
          case
            when item->>'progress' ~ '^(100|[0-9]{1,2})$' then (item->>'progress')::integer
            when item->>'done' = 'true' then 100
            else 0
          end as progress
        from jsonb_array_elements(
          case when jsonb_typeof(p.payload->'items') = 'array' then p.payload->'items'
               else '[]'::jsonb
          end
        ) with ordinality as items(item, position)
      ) as properties
    ) as averages
  ) as totals
  where jsonb_typeof(p.payload->'name') = 'string'
  );
end;
$function$;

-- Remove the old endpoint so callers cannot bypass the access code.
drop function if exists public.get_public_program_progress();
revoke all on function public.get_internal_program_progress(text) from public;
grant execute on function public.get_internal_program_progress(text) to anon, authenticated;

commit;
