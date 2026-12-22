import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { getActivityHighlights } from "../../utils/stravaStats";
import type { StravaActivity } from "../../interfaces/StravaActivity";

const db = new PGlite();
const activities: StravaActivity[] = Array.from({ length: 45 }, (_, index) => ({
  id: index + 1,
  name: index === 22 ? "100% Park" : `Activity ${index + 1}`,
  sportType: index % 2 ? "Walk" : "Ride",
  startDateLocal: new Date(Date.UTC(2026, 0, index + 1)).toISOString(),
  distanceM: 6000 + index * 200,
  movingTimeS: 1000 + index,
  elevationGainM: index + 1,
  averageSpeedMs: null,
  averageHeartrate: null,
  maxHeartrate: null,
  kudosCount: 0,
  polyline: null,
  calories: 100,
}));

interface Page {
  totalActivities: number;
  types: { key: string; count: number }[];
  years: string[];
  totals: { count: number; meters: number; seconds: number; calories: number };
  months: { month: string; count: number; meters: number }[];
  activities: { id: number; highlight_keys: string[] }[];
}

async function page(types: string[] = [], search = "", offset = 0): Promise<Page> {
  const result = await db.query<{ result: Page }>(
    "select public.strava_activity_page($1, $2, null, null, $3, 21) as result",
    [types, search, offset],
  );
  return result.rows[0].result;
}

beforeAll(async () => {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql as $$ select null::uuid $$;
  `);
  for (const file of [
    "20261116000000_strava_sync.sql",
    "20261121150000_strava_kudos_count.sql",
    "20261222150000_strava_paging.sql",
  ]) {
    await db.exec(readFileSync(resolve("supabase/migrations", file), "utf8"));
  }
  await db.exec("grant usage on schema public to anon; grant select on public.strava_activities to anon");
  for (const activity of activities) {
    await db.query(
      `insert into public.strava_activities
        (id, name, sport_type, start_date_local, distance_m, moving_time_s, elevation_gain_m, kudos_count, calories)
        values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [activity.id, activity.name, activity.sportType, activity.startDateLocal, activity.distanceM,
        activity.movingTimeS, activity.elevationGainM, activity.kudosCount, activity.calories],
    );
  }
  await db.exec("set role anon");
});

afterAll(async () => { await db.close(); });

describe("Strava paging migration", () => {
  it("pages results while preserving full-history totals, trends and highlights", async () => {
    const first = await page();
    const second = await page([], "", 21);
    const third = await page([], "", 42);
    expect([first.activities.length, second.activities.length, third.activities.length]).toEqual([21, 21, 3]);
    expect(first.totalActivities).toBe(45);
    expect(first.totals.count).toBe(45);
    expect(first.totals.meters).toBe(activities.reduce((sum, item) => sum + item.distanceM, 0));
    expect(first.months.map((month) => [month.month, month.count])).toEqual([["2026-01", 31], ["2026-02", 14]]);
    expect(first.years).toEqual(["2026"]);
    expect(first.types).toEqual([{ key: "BikeRide", count: 23 }, { key: "Walk", count: 22 }]);
    const highlights = getActivityHighlights(activities);
    for (const item of [...first.activities, ...second.activities, ...third.activities]) {
      expect(item.highlight_keys).toEqual((highlights.get(item.id) ?? []).map((highlight) => highlight.key));
    }
  });

  it("filters by category and treats search punctuation literally", async () => {
    const filtered = await page(["BikeRide"], "100%");
    expect(filtered.totals.count).toBe(1);
    expect(filtered.activities.map((item) => item.id)).toEqual([23]);
    expect(filtered.totalActivities).toBe(45);
    expect((await page([], "%_")).totals.count).toBe(0);
  });

  it("uses an inclusive start and exclusive end for date filtering", async () => {
    const result = await db.query<{ result: Page }>(
      "select public.strava_activity_page('{}', '', $1, $2, 0, 21) as result",
      ["2026-01-03T00:00:00Z", "2026-01-06T00:00:00Z"],
    );
    expect(result.rows[0].result.activities.map((item) => item.id)).toEqual([5, 4, 3]);
    expect(result.rows[0].result.totals.count).toBe(3);
    expect(result.rows[0].result.totalActivities).toBe(45);
  });

  it("preserves tied records and distance milestones across the full history", async () => {
    const extras = [101, 102].map((id) => ({
      ...activities[0], id, name: `Long ${id}`, startDateLocal: `2026-03-0${id - 100}T00:00:00.000Z`,
      distanceM: 1_000_000, elevationGainM: 1000, movingTimeS: 10000,
    }));
    await db.exec("reset role");
    for (const activity of extras) {
      await db.query(
        `insert into public.strava_activities
          (id, name, sport_type, start_date_local, distance_m, moving_time_s, elevation_gain_m, calories)
          values ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [activity.id, activity.name, activity.sportType, activity.startDateLocal, activity.distanceM,
          activity.movingTimeS, activity.elevationGainM, activity.calories],
      );
    }
    await db.exec("set role anon");
    const expected = getActivityHighlights([...activities, ...extras]);
    const first = await page();
    for (const item of first.activities) {
      expect(item.highlight_keys).toEqual((expected.get(item.id) ?? []).map((highlight) => highlight.key));
    }
    expect(first.activities[0].highlight_keys).toContain("yearly-distance");
    await db.exec("reset role; delete from public.strava_activities where id in (101, 102); set role anon");
  });

  it("uses a stable cursor if new activities arrive between pages", async () => {
    const first = await page();
    expect(first.activities[20].id).toBe(25);
    await db.exec("reset role");
    await db.query(
      "insert into public.strava_activities (id, name, sport_type, start_date_local) values (100, 'New', 'Walk', '2026-03-01T00:00:00Z')",
    );
    await db.exec("set role anon");
    const result = await db.query<{ result: Page }>(
      "select public.strava_activity_page($1, $2, null, null, $3, 21, $4, $5) as result",
      [[], "", 21, activities[24].startDateLocal, 25],
    );
    expect(result.rows[0].result.activities[0].id).toBe(24);
    expect(result.rows[0].result.totalActivities).toBe(46);
  });
});
