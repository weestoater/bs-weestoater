import { describe, expect, it } from "vitest";
import type { StravaActivity } from "../../interfaces/StravaActivity";
import { getActivityHighlights, getMonthlyActivityTrends } from "../../utils/stravaStats";

const activity = (
  id: number,
  sportType: string,
  distanceM: number,
  startDateLocal = "2026-03-15T10:00:00Z",
  movingTimeS = 3600,
  elevationGainM = 0,
): StravaActivity => ({
  id,
  name: `Activity ${id}`,
  sportType,
  startDateLocal,
  distanceM,
  movingTimeS,
  elevationGainM,
  averageSpeedMs: null,
  averageHeartrate: null,
  maxHeartrate: null,
  kudosCount: null,
  polyline: null,
  calories: null,
});

describe("getMonthlyActivityTrends", () => {
  it("groups activity counts and distances by local calendar month in chronological order", () => {
    expect(getMonthlyActivityTrends([
      activity(1, "Run", 1609.344, "2026-01-31T23:30:00Z"),
      activity(2, "Walk", 3218.688, "2025-12-01T10:00:00Z"),
      activity(3, "Run", 3218.688, "2026-01-01T00:00:00Z"),
    ])).toEqual([
      { month: "2025-12", label: "Dec 2025", count: 1, miles: 2 },
      { month: "2026-01", label: "Jan 2026", count: 2, miles: 3 },
    ]);
  });
});

describe("getActivityHighlights", () => {
  it("finds distance, elevation, and duration records per category", () => {
    const highlights = getActivityHighlights([
      activity(1, "Ride", 10000, undefined, 1200, 100),
      activity(2, "MountainBikeRide", 12000, undefined, 2400, 200),
      activity(3, "Ride", 8000, undefined, 600, 50),
      activity(4, "Run", 5000, undefined, 3600, 0),
      activity(5, "Run", 4000, undefined, 4000, 0),
    ]);

    expect(highlights.get(2)?.map(({ key }) => key)).toEqual([
      "distance-pb",
      "elevation-pb",
      "duration-pb",
    ]);
    expect(highlights.get(4)?.map(({ key }) => key)).toContain("distance-pb");
    expect(highlights.get(4)?.map(({ key }) => key)).not.toContain("duration-pb");
  });

  it("includes tied records and ignores zero-value metrics", () => {
    const highlights = getActivityHighlights([
      activity(1, "Walk", 1000),
      activity(2, "Walk", 1000),
      activity(3, "Run", 5000),
      activity(4, "WeightTraining", 0),
      activity(5, "WeightTraining", 0),
      activity(6, "Run", 1000),
    ]);

    expect(highlights.get(1)?.map(({ key }) => key)).toContain("distance-pb");
    expect(highlights.get(2)?.map(({ key }) => key)).toContain("distance-pb");
    expect(highlights.get(3)?.map(({ key }) => key)).toContain("distance-pb");
    expect(highlights.get(4)?.map(({ key }) => key)).toEqual(["duration-pb"]);
    expect(highlights.get(5)?.map(({ key }) => key)).toEqual(["duration-pb"]);
  });

  it("marks activity, weekly consistency, monthly, and yearly milestones", () => {
    const activities = Array.from({ length: 25 }, (_, index) =>
      activity(
        index + 1,
        "Run",
        index === 0 ? 1001 * 1609.344 : 1609.344,
        "2026-03-15T10:00:00Z",
        3600 + index,
      ),
    );
    const highlights = getActivityHighlights(activities);

    expect(highlights.get(1)?.map(({ key }) => key)).toEqual(
      expect.arrayContaining(["monthly-distance", "yearly-distance"]),
    );
    expect(highlights.get(3)?.find(({ key }) => key === "weekly-consistency")?.label)
      .toBe("3rd Run this week");
    expect(highlights.get(5)?.find(({ key }) => key === "weekly-consistency")?.label)
      .toBe("5th Run this week");
    expect(highlights.get(25)?.find(({ key }) => key === "activity-milestone")?.label)
      .toBe("25th activity");
  });
});
