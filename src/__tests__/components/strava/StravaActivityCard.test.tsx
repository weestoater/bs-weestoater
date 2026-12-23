import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { StravaActivityCard } from "../../../components/strava/StravaActivityCard";
import type {
  StravaActivity,
  StravaActivityDetail,
} from "../../../interfaces/StravaActivity";

const mocks = vi.hoisted(() => ({
  decodePolyline: vi.fn(),
  fetchStravaActivityDetail: vi.fn(),
}));

vi.mock("../../../utils/polylineDecoder", () => ({
  decodePolyline: mocks.decodePolyline,
}));

vi.mock("../../../utils/stravaApi", () => ({
  fetchStravaActivityDetail: mocks.fetchStravaActivityDetail,
}));

vi.mock("../../../components/strava/RouteMap", () => ({
  RouteMap: () => null,
}));

const activity: StravaActivity = {
  id: 12,
  name: "Morning Ride",
  sportType: "Ride",
  startDateLocal: "2026-03-15T10:00:00Z",
  distanceM: 5000,
  movingTimeS: 3744,
  elevationGainM: 100,
  averageSpeedMs: 3,
  averageHeartrate: 149.7,
  maxHeartrate: 185.6,
  kudosCount: 7,
  polyline: "summary-route",
  calories: null,
};

const activityDetail: StravaActivityDetail = {
  ...activity,
  polyline: null,
  description: "A clear morning route.",
  calories: 421.5,
};

describe("StravaActivityCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.decodePolyline.mockReturnValue([{ lat: 55.86, lng: -4.25 }]);
  });

  it("renders activity summary and keeps details collapsed initially", () => {
    render(<StravaActivityCard activity={activity} />);

    expect(screen.getByText("Morning Ride")).toBeInTheDocument();
    expect(screen.getByText("3.1 mi")).toBeInTheDocument();
    expect(screen.getByText("1h 2m")).toBeInTheDocument();
    expect(screen.getByText("6.7 mph")).toBeInTheDocument();
    expect(screen.getByText("328 ft")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Expand details/ }),
    ).toHaveAttribute("aria-expanded", "false");
    expect(mocks.fetchStravaActivityDetail).not.toHaveBeenCalled();
  });

  it("does not decode an unchanged route when the parent rerenders", () => {
    const { rerender } = render(<StravaActivityCard activity={activity} />);

    rerender(<StravaActivityCard activity={activity} />);

    expect(mocks.decodePolyline).toHaveBeenCalledOnce();
  });

  it("allows multiple activity details to stay open", async () => {
    mocks.fetchStravaActivityDetail.mockResolvedValue(activityDetail);
    const { container } = render(
      <>
        <StravaActivityCard activity={activity} />
        <StravaActivityCard
          activity={{ ...activity, id: 13, name: "Evening Ride" }}
        />
      </>,
    );

    const expandButtons = screen.getAllByRole("button", {
      name: /Expand details/,
    });
    fireEvent.click(expandButtons[0]);
    fireEvent.click(expandButtons[1]);

    expect(container.querySelectorAll("details[open]")).toHaveLength(2);
    expect(await screen.findAllByText("A clear morning route.")).toHaveLength(2);
  });

  it("loads detail on expansion and reuses it on later expansions", async () => {
    mocks.fetchStravaActivityDetail.mockResolvedValue(activityDetail);
    render(<StravaActivityCard activity={activity} />);

    fireEvent.click(screen.getByRole("button", { name: /Expand details/ }));

    expect(await screen.findByText("422 kcal")).toBeInTheDocument();
    expect(screen.getByText("A clear morning route.")).toBeInTheDocument();
    expect(screen.getByText("Avg Heart Rate")).toBeInTheDocument();
    expect(screen.getByText("150 bpm")).toBeInTheDocument();
    expect(screen.getByText("186 bpm")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Route Map" })).toBeInTheDocument();
    expect(mocks.decodePolyline).toHaveBeenLastCalledWith("summary-route");
    expect(mocks.decodePolyline).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole("button", { name: /Collapse details/ }));
    fireEvent.click(screen.getByRole("button", { name: /Expand details/ }));
    expect(mocks.fetchStravaActivityDetail).toHaveBeenCalledOnce();
  });

  it.each([
    [new Error("Strava unavailable"), "Strava unavailable"],
    ["unexpected response", "Failed to load activity details"],
  ])("shows an error when activity detail loading fails", async (error, message) => {
    mocks.fetchStravaActivityDetail.mockRejectedValue(error);
    const { container } = render(<StravaActivityCard activity={{ ...activity, polyline: null }} />);

    fireEvent.click(screen.getByRole("button", { name: /Expand details/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(container.querySelector(".accordion-body")).toHaveAttribute("aria-busy", "false");
    expect(container.querySelector(".skeleton-detail")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Collapse details/ }),
    ).toHaveAttribute("aria-expanded", "true");
  });

  it("does not issue a second request while detail loading is in progress", async () => {
    let resolveDetail!: (value: StravaActivityDetail) => void;
    mocks.fetchStravaActivityDetail.mockReturnValue(
      new Promise<StravaActivityDetail>((resolve) => {
        resolveDetail = resolve;
      }),
    );
    const { container } = render(<StravaActivityCard activity={{ ...activity, polyline: null }} />);

    fireEvent.click(screen.getByRole("button", { name: /Expand details/ }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Loading details",
    );
    expect(screen.getByText("3.1 mi")).toBeVisible();
    expect(container.querySelector(".accordion-body")).toHaveAttribute("aria-busy", "true");
    expect(container.querySelector(".skeleton-detail")?.parentElement).toHaveAttribute("aria-hidden", "true");
    fireEvent.click(screen.getByRole("button", { name: /Collapse details/ }));
    fireEvent.click(screen.getByRole("button", { name: /Expand details/ }));

    expect(mocks.fetchStravaActivityDetail).toHaveBeenCalledOnce();
    resolveDetail(activityDetail);
    await waitFor(() => {
      expect(screen.getByText("A clear morning route.")).toBeInTheDocument();
    });
    expect(screen.getByRole("status")).toHaveTextContent("Activity details loaded.");
    expect(container.querySelector(".accordion-body")).toHaveAttribute("aria-busy", "false");
    expect(container.querySelector(".skeleton-detail")).not.toBeInTheDocument();
  });

  it("ignores malformed activity polylines without breaking the card", () => {
    const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});
    mocks.decodePolyline.mockImplementation(() => {
      throw new Error("Malformed polyline");
    });

    render(<StravaActivityCard activity={activity} />);

    expect(screen.getByText("Morning Ride")).toBeInTheDocument();
    expect(consoleWarn).toHaveBeenCalledWith(
      "Failed to decode Strava polyline:",
      expect.any(Error),
    );
    consoleWarn.mockRestore();
  });

  it("shows N/A for a missing average speed", () => {
    render(
      <StravaActivityCard activity={{ ...activity, averageSpeedMs: null }} />,
    );

    expect(screen.getByText("N/A")).toBeInTheDocument();
  });

  it("shows kudos at the bottom of the expanded activity, not in its header", async () => {
    mocks.fetchStravaActivityDetail.mockResolvedValue(activityDetail);
    render(<StravaActivityCard activity={activity} />);

    const header = screen.getByRole("button", { name: /Expand details/ });
    expect(header).not.toHaveTextContent("kudos");
    fireEvent.click(header);
    expect(await screen.findByText("A clear morning route.")).toBeVisible();
    const kudos = screen.getByText("7 kudos");
    expect(kudos).toBeVisible();
    expect(kudos).toHaveClass("strava-kudos");
    expect(kudos.closest("p")).toBe(kudos.closest(".accordion-body")?.lastElementChild);
  });

  it("does not display zero kudos", () => {
    render(<StravaActivityCard activity={{ ...activity, kudosCount: 0 }} />);

    expect(screen.queryByText(/kudos/i)).not.toBeInTheDocument();
  });

  it("indicates when kudos are unavailable", () => {
    render(<StravaActivityCard activity={{ ...activity, kudosCount: null }} />);

    expect(screen.getByText("Kudos unavailable")).toBeInTheDocument();
  });

  it("shows a distance personal best beside kudos", async () => {
    mocks.fetchStravaActivityDetail.mockResolvedValue(activityDetail);
    const highlights = [
      { key: "distance-pb" as const, label: "Distance PB" },
      { key: "monthly-distance" as const, label: "100 mi this month" },
    ];
    render(
      <StravaActivityCard activity={activity} highlights={highlights} />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Expand details/ }));

    const kudos = await screen.findByText("7 kudos");
    const personalBest = screen.getByText("Distance PB");
    const monthlyMilestone = screen.getByText("100 mi this month");
    expect(personalBest).toBeVisible();
    expect(monthlyMilestone).toBeVisible();
    expect(personalBest.closest("p")).toBe(kudos.closest("p"));
    expect(monthlyMilestone.closest("p")).toBe(kudos.closest("p"));
  });
});
