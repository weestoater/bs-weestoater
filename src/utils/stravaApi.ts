import type {
  StravaActivity,
  StravaActivityDetail,
} from "../interfaces/StravaActivity";

import { getSupabaseClient } from "../../backend/index.js";
import { getActivityCategory, type ActivityTypeCount } from "./stravaActivityType";
import { DATE_RANGE_OPTIONS, type DateRangeValue } from "./stravaDateRange";
import { METERS_PER_MILE } from "./stravaFormat";
import { ordinal, type ActivityHighlight, type ActivityHighlightKey, type MonthlyActivityTrend, type StravaTotals } from "./stravaStats";

interface StravaActivityRow {
  id: number;
  name: string;
  sport_type: string;
  start_date_local: string;
  distance_m: number;
  moving_time_s: number;
  elevation_gain_m: number;
  average_speed_ms: number | null;
  average_heartrate: number | null;
  max_heartrate: number | null;
  kudos_count: number | null;
  summary_polyline: string | null;
  calories: number | null;
  description: string | null;
  detailed_polyline: string | null;
}

const LIST_COLUMNS =
  "id, name, sport_type, start_date_local, distance_m, moving_time_s, elevation_gain_m, average_speed_ms, average_heartrate, max_heartrate, kudos_count, summary_polyline, calories";

const DETAIL_COLUMNS = `${LIST_COLUMNS}, description, detailed_polyline`;
const ACTIVITY_PAGE_SIZE = 500;

export interface StravaPageFilters {
  types: string[];
  search: string;
  range: DateRangeValue;
  year: string;
  startDate: string;
  endDate: string;
  month?: string;
}

export interface StravaActivityPage {
  activities: StravaActivity[];
  highlights: Map<number, ActivityHighlight[]>;
  activityCount: number;
  activityTypes: [string, ActivityTypeCount][];
  years: string[];
  totals: StravaTotals;
  monthlyTrends: MonthlyActivityTrend[];
}

export interface StravaPageCursor {
  startDateLocal: string;
  id: number;
}

interface StravaPageRow extends StravaActivityRow {
  highlight_keys: ActivityHighlightKey[];
  activity_number: number;
  weekly_count: number;
}

interface StravaPageResponse {
  totalActivities: number;
  types: { key: string; count: number }[];
  years: string[];
  totals: { count: number; meters: number; seconds: number; calories: number };
  months: { month: string; count: number; meters: number }[];
  activities: StravaPageRow[];
}

function activityHighlights(row: StravaPageRow): ActivityHighlight[] {
  return row.highlight_keys.map((key) => {
    switch (key) {
      case "distance-pb": return { key, label: "Distance PB" };
      case "elevation-pb": return { key, label: "Elevation PB" };
      case "duration-pb": return { key, label: "Longest activity" };
      case "activity-milestone": return { key, label: `${ordinal(row.activity_number)} activity` };
      case "weekly-consistency": return { key, label: `${ordinal(row.weekly_count)} ${getActivityCategory(row.sport_type).label} this week` };
      case "monthly-distance": return { key, label: "100 mi this month" };
      case "yearly-distance": return { key, label: "1,000 mi this year" };
    }
  });
}

export async function fetchStravaActivityPage(
  filters: StravaPageFilters,
  offset: number,
  limit: number,
  signal: AbortSignal,
  cursor?: StravaPageCursor,
): Promise<StravaActivityPage> {
  let start: string | null = null;
  let end: string | null = null;
  const months = DATE_RANGE_OPTIONS.find((option) => option.value === filters.range)?.months;
  if (months) {
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - months);
    start = cutoff.toISOString();
  } else if (filters.range === "year" && filters.year) {
    start = `${filters.year}-01-01T00:00:00Z`;
    end = `${Number(filters.year) + 1}-01-01T00:00:00Z`;
  } else if (filters.range === "custom") {
    if (filters.startDate) start = `${filters.startDate}T00:00:00Z`;
    if (filters.endDate) {
      const nextDay = new Date(`${filters.endDate}T00:00:00Z`);
      nextDay.setUTCDate(nextDay.getUTCDate() + 1);
      end = nextDay.toISOString();
    }
  }

  if (filters.month) {
    const monthStart = new Date(`${filters.month}-01T00:00:00Z`);
    const monthEnd = new Date(monthStart);
    monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1);
    if (!start || monthStart.getTime() > Date.parse(start)) start = monthStart.toISOString();
    if (!end || monthEnd.getTime() < Date.parse(end)) end = monthEnd.toISOString();
  }

  signal.throwIfAborted();
  const { data, error } = await getSupabaseClient().rpc("strava_activity_page", {
    p_types: filters.types,
    p_search: filters.search.trim(),
    p_start: start,
    p_end: end,
    p_offset: offset,
    p_limit: limit,
    p_cursor_date: cursor?.startDateLocal ?? null,
    p_cursor_id: cursor?.id ?? null,
  }).abortSignal(signal);
  signal.throwIfAborted();
  if (error) throw new Error(error.message);
  const result: StravaPageResponse = data;
  return {
    activities: result.activities.map(toActivity),
    highlights: new Map(result.activities.map((row) => [row.id, activityHighlights(row)])),
    activityCount: result.totalActivities,
    activityTypes: result.types.map(({ key, count }) => {
      const category = getActivityCategory(key === "BikeRide" ? "Ride" : key);
      return [key, { ...category, count }];
    }),
    years: result.years,
    totals: {
      count: result.totals.count,
      miles: result.totals.meters / METERS_PER_MILE,
      minutes: result.totals.seconds / 60,
      calories: Math.round(result.totals.calories),
    },
    monthlyTrends: result.months.map(({ month, count, meters }) => ({
      month,
      label: new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", {
        month: "short", year: "numeric", timeZone: "UTC",
      }),
      count,
      miles: meters / METERS_PER_MILE,
    })),
  };
}

function toActivity(row: StravaActivityRow): StravaActivity {
  return {
    id: row.id,
    name: row.name,
    sportType: row.sport_type,
    startDateLocal: row.start_date_local,
    distanceM: row.distance_m,
    movingTimeS: row.moving_time_s,
    elevationGainM: row.elevation_gain_m,
    averageSpeedMs: row.average_speed_ms,
    averageHeartrate: row.average_heartrate,
    maxHeartrate: row.max_heartrate,
    kudosCount: row.kudos_count,
    polyline: row.summary_polyline,
    calories: row.calories,
  };
}

export async function fetchStravaActivities(signal?: AbortSignal): Promise<StravaActivity[]> {
  const activities: StravaActivity[] = [];
  const supabase = getSupabaseClient();

  for (let offset = 0; ; offset += ACTIVITY_PAGE_SIZE) {
    signal?.throwIfAborted();
    const query = supabase
      .from("strava_activities")
      .select(LIST_COLUMNS)
      .order("start_date_local", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + ACTIVITY_PAGE_SIZE - 1);
    const { data, error } = await (signal ? query.abortSignal(signal) : query);
    signal?.throwIfAborted();
    if (error) throw new Error(error.message);

    const rows = data as unknown as StravaActivityRow[];
    activities.push(...rows.map(toActivity));
    if (rows.length < ACTIVITY_PAGE_SIZE) return activities;
  }
}

export async function fetchStravaActivityDetail(
  id: number,
): Promise<StravaActivityDetail> {
  const { data, error } = await getSupabaseClient()
    .from("strava_activities")
    .select(DETAIL_COLUMNS)
    .eq("id", id)
    .single();
  if (error) throw new Error(error.message);
  const row = data as unknown as StravaActivityRow;
  return {
    ...toActivity(row),
    polyline: row.detailed_polyline ?? row.summary_polyline,
    description: row.description,
  };
}

export async function isStravaAdmin(): Promise<boolean> {
  const { data, error } = await getSupabaseClient().rpc("is_strava_admin");
  if (error) return false;
  return data === true;
}

export async function triggerStravaSync(): Promise<{
  activities: number;
  detailsFetched: number;
  rateLimited: boolean;
}> {
  const { data, error } = await getSupabaseClient().functions.invoke("strava-sync");
  if (error) {
    const context = (error as { context?: Response }).context;
    const body = context ? await context.json().catch(() => null) : null;
    throw new Error(body?.error ?? error.message);
  }
  return data;
}
