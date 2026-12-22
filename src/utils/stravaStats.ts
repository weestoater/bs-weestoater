import type { StravaActivity } from "../interfaces/StravaActivity";
import { getActivityCategory } from "./stravaActivityType";
import { METERS_PER_MILE } from "./stravaFormat";

export type ActivityHighlightKey =
  | "distance-pb"
  | "elevation-pb"
  | "duration-pb"
  | "activity-milestone"
  | "weekly-consistency"
  | "monthly-distance"
  | "yearly-distance";

export interface ActivityHighlight {
  key: ActivityHighlightKey;
  label: string;
}

export interface StravaTotals {
  count: number;
  miles: number;
  minutes: number;
  calories: number;
}

export interface MonthlyActivityTrend {
  month: string;
  label: string;
  count: number;
  miles: number;
}

export function getMonthlyActivityTrends(
  activities: StravaActivity[],
): MonthlyActivityTrend[] {
  const months = new Map<string, { count: number; meters: number }>();
  for (const activity of activities) {
    const date = new Date(activity.startDateLocal);
    if (Number.isNaN(date.getTime())) continue;
    const month = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    const totals = months.get(month) ?? { count: 0, meters: 0 };
    totals.count += 1;
    totals.meters += activity.distanceM;
    months.set(month, totals);
  }

  return [...months.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, totals]) => ({
      month,
      label: new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", {
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }),
      count: totals.count,
      miles: totals.meters / METERS_PER_MILE,
    }));
}

export function summarizeActivities(activities: StravaActivity[]): StravaTotals {
  let meters = 0;
  let seconds = 0;
  let calories = 0;
  for (const activity of activities) {
    meters += activity.distanceM;
    seconds += activity.movingTimeS;
    calories += activity.calories ?? 0;
  }
  return {
    count: activities.length,
    miles: meters / METERS_PER_MILE,
    minutes: seconds / 60,
    calories: Math.round(calories),
  };
}

interface RecordCandidate {
  count: number;
  maxValue: number;
  activityIds: number[];
}

const ACTIVITY_MILESTONES = new Set([25, 50, 100, 250, 500, 1000]);
const WEEKLY_ACTIVITY_MILESTONES = new Set([3, 5]);
const MONTHLY_DISTANCE_MILESTONE_M = 100 * METERS_PER_MILE;
const YEARLY_DISTANCE_MILESTONE_M = 1000 * METERS_PER_MILE;

function addRecordCandidate(
  records: Map<string, RecordCandidate>,
  categoryKey: string,
  activityId: number,
  value: number,
) {
  if (!Number.isFinite(value) || value <= 0) return;

  const record = records.get(categoryKey);
  if (!record) {
    records.set(categoryKey, { count: 1, maxValue: value, activityIds: [activityId] });
    return;
  }

  record.count += 1;
  if (value > record.maxValue) {
    record.maxValue = value;
    record.activityIds = [activityId];
  } else if (value === record.maxValue) {
    record.activityIds.push(activityId);
  }
}

function addHighlight(
  highlights: Map<number, ActivityHighlight[]>,
  activityId: number,
  highlight: ActivityHighlight,
) {
  const activityHighlights = highlights.get(activityId) ?? [];
  activityHighlights.push(highlight);
  highlights.set(activityId, activityHighlights);
}

export function ordinal(value: number): string {
  const lastTwoDigits = value % 100;
  const suffix =
    lastTwoDigits >= 11 && lastTwoDigits <= 13
      ? "th"
      : value % 10 === 1
        ? "st"
        : value % 10 === 2
          ? "nd"
          : value % 10 === 3
            ? "rd"
            : "th";
  return `${value}${suffix}`;
}

function getWeekKey(date: Date): string {
  const weekStart = new Date(Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
  ));
  weekStart.setUTCDate(weekStart.getUTCDate() - ((weekStart.getUTCDay() + 6) % 7));
  return weekStart.toISOString().slice(0, 10);
}

/** Returns personal records and milestones earned by each activity in the full history. */
export function getActivityHighlights(
  activities: StravaActivity[],
): Map<number, ActivityHighlight[]> {
  const highlights = new Map<number, ActivityHighlight[]>();
  const distanceRecords = new Map<string, RecordCandidate>();
  const elevationRecords = new Map<string, RecordCandidate>();
  const durationRecords = new Map<string, RecordCandidate>();

  for (const activity of activities) {
    const categoryKey = getActivityCategory(activity.sportType).key;
    addRecordCandidate(distanceRecords, categoryKey, activity.id, activity.distanceM);
    addRecordCandidate(elevationRecords, categoryKey, activity.id, activity.elevationGainM);
    addRecordCandidate(durationRecords, categoryKey, activity.id, activity.movingTimeS);
  }

  const recordTypes = [
    { records: distanceRecords, key: "distance-pb", label: "Distance PB" },
    { records: elevationRecords, key: "elevation-pb", label: "Elevation PB" },
    { records: durationRecords, key: "duration-pb", label: "Longest activity" },
  ] as const;
  for (const { records, key, label } of recordTypes) {
    for (const record of records.values()) {
      if (record.count < 2) continue;
      for (const activityId of record.activityIds) {
        addHighlight(highlights, activityId, { key, label });
      }
    }
  }

  const chronologicalActivities = activities
    .map((activity) => ({
      activity,
      timestamp: new Date(activity.startDateLocal).getTime(),
    }))
    .filter(({ timestamp }) => Number.isFinite(timestamp))
    .sort(
      (a, b) =>
        a.timestamp - b.timestamp || a.activity.id - b.activity.id,
    );

  const weeklyCounts = new Map<string, number>();
  const monthlyDistances = new Map<string, number>();
  const yearlyDistances = new Map<string, number>();

  chronologicalActivities.forEach(({ activity, timestamp }, index) => {
    const activityNumber = index + 1;
    if (ACTIVITY_MILESTONES.has(activityNumber)) {
      addHighlight(highlights, activity.id, {
        key: "activity-milestone",
        label: `${ordinal(activityNumber)} activity`,
      });
    }

    const date = new Date(timestamp);
    const category = getActivityCategory(activity.sportType);
    const weekKey = `${getWeekKey(date)}:${category.key}`;
    const weeklyCount = (weeklyCounts.get(weekKey) ?? 0) + 1;
    weeklyCounts.set(weekKey, weeklyCount);
    if (WEEKLY_ACTIVITY_MILESTONES.has(weeklyCount)) {
      addHighlight(highlights, activity.id, {
        key: "weekly-consistency",
        label: `${ordinal(weeklyCount)} ${category.label} this week`,
      });
    }

    const distanceM =
      Number.isFinite(activity.distanceM) && activity.distanceM > 0
        ? activity.distanceM
        : 0;
    const monthKey = `${date.getUTCFullYear()}-${date.getUTCMonth()}`;
    const previousMonthDistance = monthlyDistances.get(monthKey) ?? 0;
    const nextMonthDistance = previousMonthDistance + distanceM;
    monthlyDistances.set(monthKey, nextMonthDistance);
    if (
      previousMonthDistance < MONTHLY_DISTANCE_MILESTONE_M &&
      nextMonthDistance >= MONTHLY_DISTANCE_MILESTONE_M
    ) {
      addHighlight(highlights, activity.id, {
        key: "monthly-distance",
        label: "100 mi this month",
      });
    }

    const yearKey = String(date.getUTCFullYear());
    const previousYearDistance = yearlyDistances.get(yearKey) ?? 0;
    const nextYearDistance = previousYearDistance + distanceM;
    yearlyDistances.set(yearKey, nextYearDistance);
    if (
      previousYearDistance < YEARLY_DISTANCE_MILESTONE_M &&
      nextYearDistance >= YEARLY_DISTANCE_MILESTONE_M
    ) {
      addHighlight(highlights, activity.id, {
        key: "yearly-distance",
        label: "1,000 mi this year",
      });
    }
  });

  return highlights;
}
