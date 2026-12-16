alter table public.strava_activities
  add column if not exists kudos_count integer;
