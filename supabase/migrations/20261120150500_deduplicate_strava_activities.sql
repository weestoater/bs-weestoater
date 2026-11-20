with ranked_activities as (
  select
    ctid,
    row_number() over (
      partition by id
      order by details_synced_at desc nulls last, synced_at desc, ctid desc
    ) as duplicate_rank
  from public.strava_activities
)
delete from public.strava_activities as activity
using ranked_activities
where activity.ctid = ranked_activities.ctid
  and ranked_activities.duplicate_rank > 1;

do $$
declare
  activity_id_attnum smallint;
begin
  select attnum
  into activity_id_attnum
  from pg_attribute
  where attrelid = 'public.strava_activities'::regclass
    and attname = 'id'
    and not attisdropped;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.strava_activities'::regclass
      and contype in ('p', 'u')
      and conkey = array[activity_id_attnum]
  ) then
    alter table public.strava_activities
      add constraint strava_activities_id_unique unique (id);
  end if;
end
$$;
