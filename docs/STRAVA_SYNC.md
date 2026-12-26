# Strava sync

The Strava page reads activities from Supabase (`strava_activities`). An admin runs **Sync from Strava** from the Admin Dashboard's Strava card (`/admin/strava`), which calls the `strava-sync` Edge Function. The function fetches from Strava with the server-side secrets and upserts into Supabase. Activities are deduplicated by Strava activity ID, which is also enforced as a unique database key; similar names or dates with different IDs are retained as separate activities. Strava credentials never reach the browser.

Expanded activities display their kudos count when it is greater than zero. Counts are refreshed from Strava on every sync; existing activities show "Kudos unavailable" until they have been synced after the kudos migration and updated function are deployed.

On the Strava page, the **Activities** tab offers filters by type, name, rolling date range, calendar year, or custom dates (inclusive). The **Monthly trends** tab shows a chart and table of activity counts, distance and average distance. Hover over a bar or point for its summary; select it, or use the table's button, to view that month's activities. The month is applied alongside existing filters and can be removed with **Clear month**. Totals and trends reflect all matching activities, and filters remain applied when switching tabs. Activity cards load from Supabase in batches of 21; **Load more activities** requests the next batch. Totals, trends and activity highlights are calculated over the full history in the database.

Deploy the `20261222150000_strava_paging.sql` migration before deploying a frontend that uses paging. The page reports an error and offers a retry if the database function is unavailable.

## One-time setup

1. Log in and link the project (run these yourself; they open a browser):

   ```bash
   npx supabase@latest login
   npx supabase@latest link --project-ref bvagseoxnweowmdwerct
   ```

2. Apply the migrations (create the Strava tables and admin function, remove any duplicate rows with the same activity ID, and enforce ID uniqueness):

   ```bash
   npx supabase@latest db push
   ```

3. Set the function secrets. Use the current refresh token from `.strava-state.json` if it exists, since Strava rotates it. Do not use `--env-file .env`, which would also push unrelated keys:

   ```bash
   npx supabase@latest secrets set STRAVA_CLIENT_ID=... STRAVA_CLIENT_SECRET=... STRAVA_REFRESH_TOKEN=...

   Trim values before setting them. A trailing carriage return or space from `.env` makes Strava return 401 ("token refresh failed").
   ```

4. Deploy the function:

   ```bash
   npx supabase@latest functions deploy strava-sync
   ```

5. Make yourself an admin. Sign in on the site first, then run this in the Supabase SQL editor, replacing the email:

   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'you@example.com'
   on conflict do nothing;
   ```

After that the sync button appears on the Strava admin page (`/admin/strava`) for signed-in admins. The first sync stores the summaries and then fills in details for up to 80 activities per run.

Note: if an older `strava_activities` table already existed in the project, the migration's `create table if not exists` kept it and the sync failed with a missing-column error. Rename it first (for example to `strava_activities_legacy`) and re-run the migration.

## Reset activities and sync again

Syncing adds or updates activities but does not remove activities that are already in the database. If the site shows activities that do not belong there:

1. Verify that the connected Strava account is the intended account and check its activity list. Otherwise, unwanted activities may be imported again. The sync prefers the refresh token stored in `strava_tokens` over the `STRAVA_REFRESH_TOKEN` secret; do not clear it unless a valid replacement is configured.
2. Export `strava_activities` from the correct Supabase project if you need a backup. Pause any scheduled sync before clearing the table.
3. In that project's Supabase SQL Editor, run:

   ```sql
   delete from public.strava_activities;
   ```

   This removes **all** stored activities from the website database, but does not delete them from Strava. The website will show no activities until they are synced again.
4. Sign in as an admin, open `/admin/strava`, and select **Sync from Strava**. Resume any paused scheduled sync afterwards.

The sync fetches details for up to 80 activities per run. Run it again later as needed, especially if Strava's rate limit is reached.

## Scheduled sync (optional)

To sync without the button, schedule the function with `pg_cron` and `pg_net` (enable both under Database > Extensions). Store the service role key in Vault, not in the SQL itself:

```sql
select vault.create_secret('<service-role-key>', 'strava_sync_key');

select cron.schedule(
  'strava-sync',
  '*/30 * * * *',
  $$
  select net.http_post(
    url := 'https://bvagseoxnweowmdwerct.supabase.co/functions/v1/strava-sync',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'strava_sync_key')
    )
  );
  $$
);
```

## Rate limits

Strava allows about 100 requests per 15 minutes and 1000 per day. Each run makes one list request per 200 activities and up to 80 detail requests. If Strava returns 429, the run stops and the rest is picked up next time.

## Refresh token rotation

Strava issues a new refresh token on each refresh. The function saves it to `strava_tokens`, which is readable only by the service role. If you rotate the token in Strava, run `secrets set STRAVA_REFRESH_TOKEN=...` again and clear the row in `strava_tokens`.

## Fallback: JSON files on the Linux server

`scripts/sync-strava.js` is still available. It writes static JSON, which is the same data without Supabase. It is not used by the page now.

| File | Contents |
|---|---|
| `activities.json` | `{ syncedAt, activities }`, rewritten on every run |
| `activity-<id>.json` | Detail for one activity, fetched once and then reused |

Run it locally with `node --env-file=.env scripts/sync-strava.js`. Its state lives in `.strava-state.json`, which is gitignored.

