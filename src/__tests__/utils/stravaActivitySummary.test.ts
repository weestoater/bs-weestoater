import { describe, expect, it } from "vitest";
import { toActivitySummary } from "../../../supabase/functions/strava-sync/activitySummary";

describe("Strava activity summaries", () => {
  const activity = {
    id: 12,
    name: "Morning Ride",
    sport_type: "Ride",
    start_date_local: "2026-03-15T10:00:00Z",
  };

  it("uses the current kudos count on each sync, including zero", () => {
    expect(toActivitySummary({ ...activity, kudos_count: 7 }).kudos_count).toBe(7);
    expect(toActivitySummary({ ...activity, kudos_count: 0 }).kudos_count).toBe(0);
    expect(toActivitySummary({ ...activity, kudos_count: 9 }).kudos_count).toBe(9);
  });

  it("marks a missing count as unavailable", () => {
    expect(toActivitySummary(activity).kudos_count).toBeNull();
  });
});
