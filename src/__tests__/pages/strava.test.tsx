import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { StravaPage } from "../../pages/Strava";

const { fetchStravaActivities, baseActivity } = vi.hoisted(() => {
  const baseActivity = {
    id: 1001,
    name: "Morning Walk",
    sportType: "Walk",
    startDateLocal: "2026-01-01T09:00:00Z",
    distanceM: 2414,
    movingTimeS: 1790,
    elevationGainM: 30,
    averageSpeedMs: 1.34,
    averageHeartrate: 100,
    maxHeartrate: 120,
    kudosCount: 5,
    polyline: null,
    calories: 100,
  };
  return {
    baseActivity,
    fetchStravaActivities: vi.fn(() => Promise.resolve([baseActivity])),
  };
});

vi.mock("../../utils/stravaApi", () => ({
  fetchStravaActivities,
  fetchStravaActivityDetail: vi.fn(),
}));

describe("Strava page", () => {
  beforeEach(() => {
    fetchStravaActivities.mockReset();
    fetchStravaActivities.mockResolvedValue([baseActivity]);
  });

  test("loads and displays Strava activities with expandable details", async () => {
    render(<StravaPage />);

    // Check title and article is rendered
    expect(await screen.findByText("Morning Walk")).toBeInTheDocument();
    expect(screen.getByText("5 kudos")).toBeInTheDocument();

    // Sync is admin-only and lives on the admin page, not the public page
    expect(screen.queryByText("Sync from Strava")).not.toBeInTheDocument();

    // Check count message
    expect(
      await screen.findByText("1 Strava activity found."),
    ).toBeInTheDocument();

    expect(fetchStravaActivities).toHaveBeenCalled();

    // Check MVP stats labels are visible in activity card
    expect(await screen.findByText("Distance")).toBeInTheDocument();
    expect(await screen.findByText("Duration")).toBeInTheDocument();
    expect(await screen.findByText("Avg Speed")).toBeInTheDocument();
    expect(await screen.findByText("Elevation")).toBeInTheDocument();

    // Check that activity card displays formatted values
    const distanceLabels = screen.getAllByText("Distance");
    expect(distanceLabels.length).toBeGreaterThan(0); // At least one card with Distance label

    // Check expand button exists and is initially collapsed
    const expandButton = await screen.findByLabelText(/Expand details/);
    expect(expandButton).toBeInTheDocument();
    expect(expandButton).toHaveAttribute("aria-expanded", "false");

    // Check filter buttons exist
    expect(
      await screen.findByRole("button", { name: /All Types/i }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("button", { name: /Walk/i }),
    ).toBeInTheDocument();
  });

  test("rounds fractional durations to whole minutes", async () => {
    render(<StravaPage />);
    // movingTimeS 1790 is 29.8 minutes, so this must not render a float like 29.83333m
    // Summary total and card both render "30m", so match all of them
    expect((await screen.findAllByText("30m")).length).toBeGreaterThan(0);
    expect(screen.queryByText(/29\.8/)).not.toBeInTheDocument();
  });

  test("groups all ride variants under a single Bike filter", async () => {
    fetchStravaActivities.mockResolvedValueOnce([
      { ...baseActivity, id: 1, sportType: "MountainBikeRide" },
      { ...baseActivity, id: 2, sportType: "GravelRide" },
    ]);
    render(<StravaPage />);
    expect(
      await screen.findByRole("button", { name: /Bike \(2\)/ }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /MountainBikeRide|GravelRide/ })).toBeNull();
  });

  test("marks the longest distance in an activity category as a personal best", async () => {
    fetchStravaActivities.mockResolvedValueOnce([
      baseActivity,
      { ...baseActivity, id: 1002, distanceM: 2000 },
    ]);
    render(<StravaPage />);

    expect(await screen.findAllByText("Morning Walk")).toHaveLength(2);
    fireEvent.click(screen.getAllByRole("button", { name: /Expand details/ })[0]);

    expect(await screen.findByText("Distance PB")).toBeVisible();
    expect(screen.getAllByText("Distance PB")).toHaveLength(1);
  });

  test("shows the loading indicator while activities are pending", () => {
    fetchStravaActivities.mockReturnValueOnce(new Promise(() => {}));
    render(<StravaPage />);

    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.queryByText("Summary")).not.toBeInTheDocument();
  });

  test.each([
    [new Error("Strava is unavailable"), "Strava is unavailable"],
    ["unexpected response", "Failed to load Strava activities"],
  ])("shows load failures without rendering activity summaries", async (error, message) => {
    fetchStravaActivities.mockRejectedValueOnce(error);
    render(<StravaPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.queryByText("Summary")).not.toBeInTheDocument();
  });

  test("shows an empty summary and hides activity filters when no records exist", async () => {
    fetchStravaActivities.mockResolvedValueOnce([]);
    render(<StravaPage />);

    expect(await screen.findByText("0 Strava activities found.")).toBeInTheDocument();
    expect(screen.getByText("Total Distance")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Filter by activity type" }))
      .not.toBeInTheDocument();
    expect(screen.queryByLabelText("Date range")).not.toBeInTheDocument();
  });

  test("filters by activity type and date range and can restore all activities", async () => {
    fetchStravaActivities.mockResolvedValueOnce([
      { ...baseActivity, id: 1, sportType: "Walk" },
      {
        ...baseActivity,
        id: 2,
        sportType: "Run",
        startDateLocal: "2024-01-01T09:00:00Z",
      },
    ]);
    render(<StravaPage />);

    fireEvent.click(await screen.findByRole("button", { name: /Run \(1\)/ }));
    expect(await screen.findByText("1 Strava Run activity found.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /All Types/ }));
    expect(await screen.findByText("2 Strava activities found.")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Date range"), {
      target: { value: "12" },
    });
    expect(await screen.findByText("1 Strava activity found.")).toBeInTheDocument();
  });
});

