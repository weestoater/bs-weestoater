-- Return a page of activities alongside summaries computed over the complete history.
create or replace function public.strava_activity_page(
  p_types text[] default '{}',
  p_search text default '',
  p_start timestamptz default null,
  p_end timestamptz default null,
  p_offset integer default 0,
  p_limit integer default 21,
  p_cursor_date timestamptz default null,
  p_cursor_id bigint default null
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public, pg_temp
as $$
begin
  if p_offset is null or p_offset < 0 or p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'Invalid Strava page bounds';
  end if;
  if (p_cursor_date is null) <> (p_cursor_id is null) then
    raise exception 'Invalid Strava page cursor';
  end if;

  return (
    with source as materialized (
      select a.*,
        case when a.sport_type in ('Ride', 'MountainBikeRide', 'GravelRide', 'EBikeRide', 'VirtualRide')
          then 'BikeRide' else a.sport_type end as category,
        a.start_date_local at time zone 'UTC' as utc_date
      from public.strava_activities a
    ),
    history as (
      select s.*,
        row_number() over (order by start_date_local, id) as activity_number,
        row_number() over (partition by category, date_trunc('week', utc_date) order by start_date_local, id) as weekly_count,
        max(distance_m) filter (where distance_m > 0 and distance_m < 'Infinity'::float8) over (partition by category) as max_distance,
        max(elevation_gain_m) filter (where elevation_gain_m > 0 and elevation_gain_m < 'Infinity'::float8) over (partition by category) as max_elevation,
        max(moving_time_s) filter (where moving_time_s > 0) over (partition by category) as max_duration,
        count(*) filter (where distance_m > 0 and distance_m < 'Infinity'::float8) over (partition by category) as distance_count,
        count(*) filter (where elevation_gain_m > 0 and elevation_gain_m < 'Infinity'::float8) over (partition by category) as elevation_count,
        count(*) filter (where moving_time_s > 0) over (partition by category) as duration_count,
        sum(case when distance_m > 0 and distance_m < 'Infinity'::float8 then distance_m else 0 end)
          over (partition by date_trunc('month', utc_date) order by start_date_local, id rows unbounded preceding) as monthly_distance,
        sum(case when distance_m > 0 and distance_m < 'Infinity'::float8 then distance_m else 0 end)
          over (partition by date_trunc('year', utc_date) order by start_date_local, id rows unbounded preceding) as yearly_distance
      from source s
    ),
    matching as materialized (
      select * from history
      where (coalesce(cardinality(p_types), 0) = 0 or category = any(p_types))
        and (p_start is null or start_date_local >= p_start)
        and (p_end is null or start_date_local < p_end)
        and position(lower(trim(coalesce(p_search, ''))) in lower(name)) > 0
    ),
    page as (
      select * from matching
      where p_cursor_date is null or (start_date_local, id) < (p_cursor_date, p_cursor_id)
      order by start_date_local desc, id desc
      limit p_limit offset case when p_cursor_date is null then p_offset else 0 end
    ),
    type_counts as (
      select category, count(*) as count, max(start_date_local) as latest,
        (array_agg(id order by start_date_local desc, id desc))[1] as latest_id
      from source group by category
    ),
    month_counts as (
      select to_char(date_trunc('month', utc_date), 'YYYY-MM') as month,
        count(*) as count, sum(distance_m) as meters
      from matching group by date_trunc('month', utc_date)
    )
    select jsonb_build_object(
      'totalActivities', (select count(*) from source),
      'types', coalesce((select jsonb_agg(jsonb_build_object('key', category, 'count', count)
        order by count desc, latest desc, latest_id desc) from type_counts), '[]'::jsonb),
      'years', coalesce((select jsonb_agg(year order by year desc) from
        (select distinct to_char(utc_date, 'YYYY') as year from source) y), '[]'::jsonb),
      'totals', (select jsonb_build_object('count', count(*), 'meters', coalesce(sum(distance_m), 0),
        'seconds', coalesce(sum(moving_time_s), 0), 'calories', coalesce(sum(calories), 0)) from matching),
      'months', coalesce((select jsonb_agg(jsonb_build_object('month', month, 'count', count, 'meters', meters)
        order by month) from month_counts), '[]'::jsonb),
      'activities', coalesce((select jsonb_agg(jsonb_build_object(
        'id', id, 'name', name, 'sport_type', sport_type, 'start_date_local', start_date_local,
        'distance_m', distance_m, 'moving_time_s', moving_time_s, 'elevation_gain_m', elevation_gain_m,
        'average_speed_ms', average_speed_ms, 'average_heartrate', average_heartrate,
        'max_heartrate', max_heartrate, 'kudos_count', kudos_count,
        'summary_polyline', summary_polyline, 'calories', calories,
        'highlight_keys', array_remove(array[
          case when distance_count >= 2 and distance_m = max_distance then 'distance-pb' end,
          case when elevation_count >= 2 and elevation_gain_m = max_elevation then 'elevation-pb' end,
          case when duration_count >= 2 and moving_time_s = max_duration then 'duration-pb' end,
          case when activity_number in (25, 50, 100, 250, 500, 1000) then 'activity-milestone' end,
          case when weekly_count in (3, 5) then 'weekly-consistency' end,
          case when monthly_distance >= 160934.4 and monthly_distance -
            case when distance_m > 0 and distance_m < 'Infinity'::float8 then distance_m else 0 end < 160934.4
            then 'monthly-distance' end,
          case when yearly_distance >= 1609344 and yearly_distance -
            case when distance_m > 0 and distance_m < 'Infinity'::float8 then distance_m else 0 end < 1609344
            then 'yearly-distance' end
        ], null),
        'activity_number', activity_number, 'weekly_count', weekly_count
      ) order by start_date_local desc, id desc) from page), '[]'::jsonb)
    )
  );
end;
$$;

revoke all on function public.strava_activity_page(text[], text, timestamptz, timestamptz, integer, integer, timestamptz, bigint) from public;
grant execute on function public.strava_activity_page(text[], text, timestamptz, timestamptz, integer, integer, timestamptz, bigint) to anon, authenticated, service_role;
