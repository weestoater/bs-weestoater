import { act, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { SeasonPage } from "../../pages/SeasonPage";

const mocks = vi.hoisted(() => ({
  seasonId: "2024-25",
  getSeason: vi.fn(),
}));

vi.mock("react-router-dom", () => ({
  useParams: () => ({ seasonId: mocks.seasonId }),
  Navigate: () => null,
}));
vi.mock("../../../backend/index.js", () => ({
  getSupabaseClient: () => ({}),
  createDatabaseService: () => ({ getFootballSeasonComplete: mocks.getSeason }),
}));
vi.mock("../../content/football/footballSeasonsNav", () => ({
  FootballSeasonsNav: () => null,
}));
vi.mock("../../components/football/footballSeasonResults", () => ({
  FootballSeasonResults: ({ matches }: { matches: { season: string } }) => <p>{matches.season}</p>,
}));

it("keeps the current season when an earlier request finishes late", async () => {
  let resolveOld!: (value: { matches: never[] }) => void;
  mocks.getSeason
    .mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }))
    .mockResolvedValueOnce({ matches: [] });

  const { rerender } = render(<SeasonPage />);
  mocks.seasonId = "2025-26";
  rerender(<SeasonPage />);
  expect(await screen.findByText("2025-26")).toBeInTheDocument();

  await act(async () => { resolveOld({ matches: [] }); });
  expect(screen.getByText("2025-26")).toBeInTheDocument();
  expect(screen.queryByText("2024-25")).not.toBeInTheDocument();
});
