import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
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

vi.mock("ag-charts-react", () => ({ AgCharts: () => null }));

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

    // Check MVP stats belong to the activity card, not the monthly trends table.
    const activityDetails = screen.getByText("Morning Walk").closest(".accordion-body");
    expect(activityDetails).toHaveTextContent("Distance");
    expect(activityDetails).toHaveTextContent("Duration");
    expect(activityDetails).toHaveTextContent("Avg Speed");
    expect(activityDetails).toHaveTextContent("Elevation");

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
    fireEvent.click(screen.getByRole("tab", { name: "Monthly trends" }));
    expect(screen.getByText("No monthly trends are available for the selected filters.")).toBeVisible();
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

  test("combines name, type, year and custom-date filters and clears them", async () => {
    fetchStravaActivities.mockResolvedValueOnce([
      { ...baseActivity, id: 1, name: "Park Walk", startDateLocal: "2025-12-31T23:30:00Z" },
      { ...baseActivity, id: 2, name: "Park Run", sportType: "Run", startDateLocal: "2026-01-01T00:30:00Z" },
      { ...baseActivity, id: 3, name: "Hill Walk", startDateLocal: "2026-01-31T23:30:00Z" },
    ]);
    render(<StravaPage />);

    fireEvent.change(await screen.findByLabelText("Search activity names"), { target: { value: " pArK " } });
    expect(screen.getByText("2 Strava activities found.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Date range"), { target: { value: "year" } });
    fireEvent.change(screen.getByLabelText("Year"), { target: { value: "2025" } });
    expect(screen.getByText("1 Strava activity found.")).toBeInTheDocument();
    expect(screen.getByText("Park Walk")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Date range"), { target: { value: "custom" } });
    fireEvent.change(screen.getByLabelText("From date"), { target: { value: "2026-01-01" } });
    fireEvent.change(screen.getByLabelText("To date"), { target: { value: "2026-01-31" } });
    fireEvent.click(screen.getByRole("button", { name: /Run \(1\)/ }));
    expect(screen.getByText("1 Strava Run activity found.")).toBeInTheDocument();
    expect(screen.getByText("Park Run")).toBeInTheDocument();
    expect(screen.queryByText("Park Walk")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("To date"), { target: { value: "2025-12-31" } });
    expect(screen.getByRole("alert")).toHaveTextContent("From date must be on or before to date.");
    expect(screen.queryByText("Totals")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Monthly trends" }));
    expect(screen.getByText("Correct the date range on the Activities tab to see monthly trends.")).toBeVisible();
    fireEvent.click(screen.getByRole("tab", { name: "Activities" }));
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByText("3 Strava activities found.")).toBeInTheDocument();
    expect(screen.getByLabelText("Search activity names")).toHaveValue("");
  });

  test("keeps totals and monthly trends across all matches while loading cards in batches", async () => {
    fetchStravaActivities.mockResolvedValueOnce(
      Array.from({ length: 41 }, (_, index) => ({
        ...baseActivity,
        id: index + 1,
        name: `Walk ${index + 1}`,
        distanceM: 1609.344,
        startDateLocal: index === 40 ? "2025-12-31T23:59:00Z" : "2026-01-01T09:00:00Z",
      })),
    );
    render(<StravaPage />);

    expect(await screen.findByText("41 Strava activities found.")).toBeInTheDocument();
    expect(screen.getByText("41.0 mi")).toBeInTheDocument();
    expect(screen.getByText("Showing 20 of 41 activities.")).toBeInTheDocument();
    expect(screen.queryByText("Walk 21")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Monthly trends" }));
    fireEvent.click(screen.getByText("View monthly trends as a table"));
    const table = screen.getByRole("table", { name: "Monthly activity count and distance" });
    expect(within(table).getByRole("row", { name: /Dec 2025 1 1.0 mi/ })).toBeInTheDocument();
    expect(within(table).getByRole("row", { name: /Jan 2026 40 40.0 mi/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Activities" }));
    fireEvent.click(screen.getByRole("button", { name: "Load more activities" }));
    expect(screen.getByText("Showing 40 of 41 activities.")).toBeInTheDocument();
    expect(screen.getByText("Walk 21")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Search activity names"), { target: { value: "Walk" } });
    expect(screen.getByText("Showing 20 of 41 activities.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Load more activities" }));
    fireEvent.click(screen.getByRole("button", { name: "Load more activities" }));
    expect(screen.getByText("Showing 41 of 41 activities.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Load more activities" })).not.toBeInTheDocument();
  });

  test("switches tabs by keyboard and retains filters for the monthly trends", async () => {
    fetchStravaActivities.mockResolvedValueOnce([
      { ...baseActivity, id: 1, name: "Park Walk", distanceM: 1609.344 },
      { ...baseActivity, id: 2, name: "Hill Walk", distanceM: 3218.688 },
    ]);
    render(<StravaPage />);

    fireEvent.change(await screen.findByLabelText("Search activity names"), {
      target: { value: "Park" },
    });
    const activitiesTab = screen.getByRole("tab", { name: "Activities" });
    const trendsTab = screen.getByRole("tab", { name: "Monthly trends" });
    expect(activitiesTab).toHaveAttribute("aria-selected", "true");
    expect(trendsTab).toHaveAttribute("tabindex", "-1");
    expect(screen.queryByRole("heading", { name: "Monthly trends" })).not.toBeInTheDocument();

    activitiesTab.focus();
    fireEvent.keyDown(activitiesTab, { key: "ArrowRight" });
    expect(trendsTab).toHaveFocus();
    expect(trendsTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "Monthly trends" })).toBeVisible();
    expect(screen.getByText("Totals")).toBeVisible();
    expect(within(screen.getByRole("region", { name: "Totals" })).getByText("1.0 mi")).toBeVisible();
    fireEvent.click(screen.getByText("View monthly trends as a table"));
    expect(screen.getByRole("row", { name: /Jan 2026 1 1.0 mi/ })).toBeInTheDocument();

    fireEvent.keyDown(trendsTab, { key: "Home" });
    expect(activitiesTab).toHaveFocus();
    expect(screen.getByLabelText("Search activity names")).toHaveValue("Park");
    expect(screen.getByText("1 Strava activity found.")).toBeVisible();
  });
});

