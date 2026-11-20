import { describe, expect, it } from "vitest";
import { deduplicateActivitiesById } from "../../../supabase/functions/strava-sync/activityDedupe";

describe("deduplicateActivitiesById", () => {
  it("keeps the first activity for each ID and preserves API order", () => {
    const activities = [
      { id: 1, name: "First" },
      { id: 2, name: "Second" },
      { id: 1, name: "Repeated first" },
    ];

    expect(deduplicateActivitiesById(activities)).toEqual([
      { id: 1, name: "First" },
      { id: 2, name: "Second" },
    ]);
  });
});
