import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchStravaActivities, fetchStravaActivityDetail, fetchStravaActivityPage } from "../../utils/stravaApi";

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  order: vi.fn(),
  range: vi.fn(),
  abortSignal: vi.fn(),
  eq: vi.fn(),
  single: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock("../../../backend/index.js", () => ({
  getSupabaseClient: () => ({ from: () => ({ select: mocks.select }), rpc: mocks.rpc }),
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
    mocks.order.mockReturnValue({ order: mocks.order, range: mocks.range });
    mocks.eq.mockReturnValue({ single: mocks.single });
  });

  it("requests and maps counts for the activity list", async () => {
    mocks.range.mockResolvedValue({ data: [row, { ...row, id: 13, kudos_count: null }], error: null });

    const activities = await fetchStravaActivities();

    expect(mocks.select).toHaveBeenCalledWith(expect.stringContaining("kudos_count"));
    expect(mocks.order).toHaveBeenCalledWith("id", { ascending: false });
    expect(mocks.range).toHaveBeenCalledWith(0, 499);
    expect(activities.map((activity) => activity.kudosCount)).toEqual([7, null]);
  });

  it("loads every page of activity history", async () => {
    const page = Array.from({ length: 500 }, (_, index) => ({
      ...row,
      id: index + 1,
    }));
    mocks.range
      .mockResolvedValueOnce({ data: page, error: null })
      .mockResolvedValueOnce({ data: [{ ...row, id: 501 }], error: null });

    const activities = await fetchStravaActivities();

    expect(mocks.range).toHaveBeenNthCalledWith(1, 0, 499);
    expect(mocks.range).toHaveBeenNthCalledWith(2, 500, 999);
    expect(activities).toHaveLength(501);
  });

  it("passes the abort signal to every page", async () => {
    const controller = new AbortController();
    const page = Array.from({ length: 500 }, (_, index) => ({ ...row, id: index + 1 }));
    mocks.range.mockReturnValue({ abortSignal: mocks.abortSignal });
    mocks.abortSignal
      .mockResolvedValueOnce({ data: page, error: null })
      .mockResolvedValueOnce({ data: [row], error: null });

    expect(await fetchStravaActivities(controller.signal)).toHaveLength(501);
    expect(mocks.abortSignal).toHaveBeenCalledTimes(2);
    expect(mocks.abortSignal).toHaveBeenNthCalledWith(1, controller.signal);
    expect(mocks.abortSignal).toHaveBeenNthCalledWith(2, controller.signal);
  });

  it("stops pagination when a request is aborted", async () => {
    const controller = new AbortController();
    const page = Array.from({ length: 500 }, (_, index) => ({ ...row, id: index + 1 }));
    mocks.range.mockReturnValue({ abortSignal: mocks.abortSignal });
    mocks.abortSignal.mockImplementationOnce(() => {
      controller.abort();
      return Promise.resolve({ data: page, error: null });
    });

    await expect(fetchStravaActivities(controller.signal)).rejects.toMatchObject({ name: "AbortError" });
    expect(mocks.range).toHaveBeenCalledTimes(1);
  });

  it("maps a zero count in activity detail", async () => {
    mocks.single.mockResolvedValue({ data: { ...row, kudos_count: 0 }, error: null });

    expect((await fetchStravaActivityDetail(12)).kudosCount).toBe(0);
    expect(mocks.select).toHaveBeenCalledWith(expect.stringContaining("kudos_count"));
  });

  it("requests one filtered page and maps totals, trends and history highlights", async () => {
    const controller = new AbortController();
    mocks.rpc.mockReturnValue({ abortSignal: mocks.abortSignal });
    mocks.abortSignal.mockResolvedValue({
      data: {
        totalActivities: 30,
        types: [{ key: "BikeRide", count: 30 }],
        years: ["2026"],
        totals: { count: 22, meters: 1609.344, seconds: 60, calories: 1.5 },
        months: [{ month: "2026-03", count: 22, meters: 1609.344 }],
        activities: [{ ...row, highlight_keys: ["weekly-consistency", "distance-pb"], weekly_count: 3, activity_number: 25 }],
      },
      error: null,
    });

    const result = await fetchStravaActivityPage({
      types: ["BikeRide"], search: " ride ", range: "custom", year: "",
      startDate: "2026-03-01", endDate: "2026-03-31",
    }, 21, 21, controller.signal, { id: 8, startDateLocal: "2026-03-15T10:00:00Z" });

    expect(mocks.rpc).toHaveBeenCalledWith("strava_activity_page", {
      p_types: ["BikeRide"], p_search: "ride",
      p_start: "2026-03-01T00:00:00Z", p_end: "2026-04-01T00:00:00.000Z",
      p_offset: 21, p_limit: 21,
      p_cursor_date: "2026-03-15T10:00:00Z", p_cursor_id: 8,
    });
    expect(mocks.abortSignal).toHaveBeenCalledWith(controller.signal);
    expect(result.activities[0].id).toBe(12);
    expect(result.activityTypes[0][1].label).toBe("Bike");
    expect(result.totals).toEqual({ count: 22, miles: 1, minutes: 1, calories: 2 });
    expect(result.monthlyTrends[0]).toEqual({ month: "2026-03", label: "Mar 2026", count: 22, miles: 1 });
    expect(result.highlights.get(12)).toEqual([
      { key: "weekly-consistency", label: "3rd Bike this week" },
      { key: "distance-pb", label: "Distance PB" },
    ]);
  });

  it("surfaces page query failures", async () => {
    mocks.rpc.mockReturnValue({ abortSignal: mocks.abortSignal });
    mocks.abortSignal.mockResolvedValue({ data: null, error: { message: "Page unavailable" } });
    await expect(fetchStravaActivityPage(
      { types: [], search: "", range: "all", year: "", startDate: "", endDate: "" },
      0, 21, new AbortController().signal,
    )).rejects.toThrow("Page unavailable");
  });

  it.each([
    ["2026-01", "2026-01-10", "2026-02-20", "2026-01-10T00:00:00Z", "2026-02-01T00:00:00.000Z"],
    ["2024-02", "2024-01-01", "2024-02-15", "2024-02-01T00:00:00.000Z", "2024-02-16T00:00:00.000Z"],
    ["2024-02", "", "", "2024-02-01T00:00:00.000Z", "2024-03-01T00:00:00.000Z"],
  ])("intersects month %s with custom dates", async (month, startDate, endDate, start, end) => {
    mocks.rpc.mockReturnValue({ abortSignal: mocks.abortSignal });
    mocks.abortSignal.mockResolvedValue({
      data: { totalActivities: 0, types: [], years: [], totals: { count: 0, meters: 0, seconds: 0, calories: 0 }, months: [], activities: [] },
      error: null,
    });
    await fetchStravaActivityPage(
      { types: [], search: "", range: "custom", year: "", startDate, endDate, month },
      0, 21, new AbortController().signal,
    );
    expect(mocks.rpc).toHaveBeenCalledWith("strava_activity_page", expect.objectContaining({ p_start: start, p_end: end }));
  });

  it("keeps the rolling-range cutoff when a selected month starts earlier", async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-03-15T12:00:00Z"));
      mocks.rpc.mockReturnValue({ abortSignal: mocks.abortSignal });
      mocks.abortSignal.mockResolvedValue({
        data: { totalActivities: 0, types: [], years: [], totals: { count: 0, meters: 0, seconds: 0, calories: 0 }, months: [], activities: [] },
        error: null,
      });
      const cutoff = new Date();
      cutoff.setMonth(cutoff.getMonth() - 1);
      await fetchStravaActivityPage(
        { types: [], search: "", range: "1", year: "", startDate: "", endDate: "", month: "2026-02" },
        0, 21, new AbortController().signal,
      );
      expect(mocks.rpc).toHaveBeenCalledWith("strava_activity_page", expect.objectContaining({
        p_start: cutoff.toISOString(), p_end: "2026-03-01T00:00:00.000Z",
      }));
    } finally {
      vi.useRealTimers();
    }
  });
});
