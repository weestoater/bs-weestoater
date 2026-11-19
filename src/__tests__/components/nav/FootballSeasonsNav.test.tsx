import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { FootballSeasonsNav } from "../../../components/nav/FootballSeasonsNav";
import { TestWrapper } from "../../testUtils";

const mocks = vi.hoisted(() => ({
  getSupabaseClient: vi.fn(),
  createDatabaseService: vi.fn(),
  getFootballSeasons: vi.fn(),
}));

vi.mock("../../../../backend/index.js", () => ({
  getSupabaseClient: mocks.getSupabaseClient,
  createDatabaseService: mocks.createDatabaseService,
}));

describe("components FootballSeasonsNav", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSupabaseClient.mockReturnValue({});
    mocks.createDatabaseService.mockReturnValue({
      getFootballSeasons: mocks.getFootballSeasons,
    });
    mocks.getFootballSeasons.mockResolvedValue([
      { season_id: "2025-26", display_name: "2025-26", is_active: true },
      { season_id: "2024-25", display_name: "2024-25", is_active: false },
    ]);
  });

  it("renders active and historical season links", async () => {
    render(
      <TestWrapper>
        <FootballSeasonsNav />
      </TestWrapper>,
    );

    expect(await screen.findByRole("navigation", { name: "Football seasons" }))
      .toBeInTheDocument();
    expect(screen.getByText("2025-26")).toHaveAttribute("href", "/football");
    expect(screen.getByText("2024-25")).toHaveAttribute(
      "href",
      "/season/2024-25",
    );
    expect(mocks.createDatabaseService).toHaveBeenCalledWith({});
    expect(mocks.getFootballSeasons).toHaveBeenCalledOnce();
  });

  it("shows a loading message until seasons resolve", async () => {
    let resolveSeasons!: (seasons: []) => void;
    mocks.getFootballSeasons.mockReturnValue(
      new Promise<[]>((resolve) => {
        resolveSeasons = resolve;
      }),
    );
    render(
      <TestWrapper>
        <FootballSeasonsNav />
      </TestWrapper>,
    );

    expect(screen.getByText("Loading seasons...")).toBeInTheDocument();
    resolveSeasons([]);
    await waitFor(() => {
      expect(screen.queryByText("Loading seasons...")).not.toBeInTheDocument();
    });
  });

  it("renders nothing when no seasons are available", async () => {
    mocks.getFootballSeasons.mockResolvedValue([]);
    const { container } = render(
      <TestWrapper>
        <FootballSeasonsNav />
      </TestWrapper>,
    );

    await waitFor(() => {
      expect(container.querySelector('[aria-label="Football seasons"]')).toBeNull();
    });
  });

  it("treats a null season result as empty", async () => {
    mocks.getFootballSeasons.mockResolvedValue(null);
    const { container } = render(
      <TestWrapper>
        <FootballSeasonsNav />
      </TestWrapper>,
    );

    await waitFor(() => {
      expect(container.querySelector('[aria-label="Football seasons"]')).toBeNull();
    });
  });

  it("keeps the empty navigation state and logs load failures", async () => {
    const error = new Error("Database unavailable");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.getFootballSeasons.mockRejectedValue(error);
    const { container } = render(
      <TestWrapper>
        <FootballSeasonsNav />
      </TestWrapper>,
    );

    await waitFor(() => {
      expect(container.querySelector('[aria-label="Football seasons"]')).toBeNull();
    });
    expect(consoleError).toHaveBeenCalledWith(
      "Failed to load seasons:",
      error,
    );
  });
});
