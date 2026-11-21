-- Existing permissive policies are retained for public reads, but cannot
-- bypass these restrictive policies. The service role bypasses RLS.
do $$
declare
  target_table text;
  operation text;
  visibility text;
begin
  foreach target_table in array array[
    'books', 'articles', 'content_blocks', 'navigation_items', 'site_config',
    'pages', 'media_library', 'cv_entries', 'activity_log',
    'slimming_world_profiles', 'slimming_world_entries', 'slimming_world_target_weights',
    'football_seasons', 'football_matches', 'football_match_goals',
    'football_match_cards', 'football_season_stats', 'football_players',
    'garmin_activities', 'daily_steps'
  ] loop
    if to_regclass(format('public.%I', target_table)) is null then
      continue;
    end if;

    execute format('alter table public.%I enable row level security', target_table);
    execute format('drop policy if exists "Admin access" on public.%I', target_table);
    execute format(
      'create policy "Admin access" on public.%I for all to authenticated using (public.is_strava_admin()) with check (public.is_strava_admin())',
      target_table
    );

    foreach operation in array array['insert', 'update', 'delete'] loop
      execute format('drop policy if exists %I on public.%I', 'Restrict ' || operation || ' to admins', target_table);
      if operation = 'insert' then
        execute format(
          'create policy %I on public.%I as restrictive for insert with check (public.is_strava_admin())',
          'Restrict ' || operation || ' to admins', target_table
        );
      elsif operation = 'update' then
        execute format(
          'create policy %I on public.%I as restrictive for update using (public.is_strava_admin()) with check (public.is_strava_admin())',
          'Restrict ' || operation || ' to admins', target_table
        );
      else
        execute format(
          'create policy %I on public.%I as restrictive for delete using (public.is_strava_admin())',
          'Restrict ' || operation || ' to admins', target_table
        );
      end if;
    end loop;

    visibility := case target_table
      when 'books' then 'published = true'
      when 'articles' then
        case when exists (
          select 1 from information_schema.columns
          where table_schema = 'public' and columns.table_name = target_table
            and column_name = 'publish_at'
        ) then 'published = true and (publish_at is null or publish_at <= now())'
        else 'published = true' end
      when 'content_blocks' then 'published = true and (publish_at is null or publish_at <= now()) and (unpublish_at is null or unpublish_at > now())'
      when 'navigation_items' then 'visible = true'
      when 'pages' then 'published = true and (publish_at is null or publish_at <= now())'
      when 'cv_entries' then 'visible = true'
      when 'activity_log' then 'false'
      else null
    end;

    if visibility is not null then
      execute format('drop policy if exists "Restrict non-admin reads" on public.%I', target_table);
      execute format(
        'create policy "Restrict non-admin reads" on public.%I as restrictive for select using (public.is_strava_admin() or (%s))',
        target_table, visibility
      );
    end if;
  end loop;
end
$$;

-- Protect the images bucket even if another permissive storage policy exists.
drop policy if exists "Restrict images insert to admins" on storage.objects;
drop policy if exists "Restrict images update to admins" on storage.objects;
drop policy if exists "Restrict images delete to admins" on storage.objects;

create policy "Restrict images insert to admins" on storage.objects as restrictive
  for insert with check (bucket_id <> 'images' or public.is_strava_admin());
create policy "Restrict images update to admins" on storage.objects as restrictive
  for update using (bucket_id <> 'images' or public.is_strava_admin())
  with check (bucket_id <> 'images' or public.is_strava_admin());
create policy "Restrict images delete to admins" on storage.objects as restrictive
  for delete using (bucket_id <> 'images' or public.is_strava_admin());
