import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchStravaActivities, fetchStravaActivityDetail } from "../../utils/stravaApi";

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  order: vi.fn(),
  eq: vi.fn(),
  single: vi.fn(),
}));

vi.mock("../../../backend/index.js", () => ({
  getSupabaseClient: () => ({ from: () => ({ select: mocks.select }) }),
}));

describe("Strava activity data", () => {
  const row = {
    id: 12,
    name: "Morning Ride",
    sport_type: "Ride",
    start_date_local: "2026-03-15T10:00:00Z",
    distance_m: 5000,
    moving_time_s: 1000,
    elevation_gain_m: 50,
    average_speed_ms: 5,
    average_heartrate: null,
    max_heartrate: null,
    kudos_count: 7,
    summary_polyline: null,
    calories: null,
    description: null,
    detailed_polyline: null,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.select.mockReturnValue({ order: mocks.order, eq: mocks.eq });
    mocks.eq.mockReturnValue({ single: mocks.single });
  });

  it("requests and maps counts for the activity list", async () => {
    mocks.order.mockResolvedValue({ data: [row, { ...row, id: 13, kudos_count: null }], error: null });

    const activities = await fetchStravaActivities();

    expect(mocks.select).toHaveBeenCalledWith(expect.stringContaining("kudos_count"));
    expect(activities.map((activity) => activity.kudosCount)).toEqual([7, null]);
  });

  it("maps a zero count in activity detail", async () => {
    mocks.single.mockResolvedValue({ data: { ...row, kudos_count: 0 }, error: null });

    expect((await fetchStravaActivityDetail(12)).kudosCount).toBe(0);
    expect(mocks.select).toHaveBeenCalledWith(expect.stringContaining("kudos_count"));
  });
});
