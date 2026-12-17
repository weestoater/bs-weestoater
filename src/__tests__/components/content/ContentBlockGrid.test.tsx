import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ContentBlockGrid } from "../../../components/content/ContentBlockGrid";

const mocks = vi.hoisted(() => ({
  client: {},
  getContentBlocksForPage: vi.fn().mockResolvedValue([]),
  createContentService: vi.fn(),
}));

vi.mock("../../../../backend", () => ({
  getSupabaseClient: () => mocks.client,
  createContentService: mocks.createContentService,
}));

describe("ContentBlockGrid", () => {
  it("uses the shared Supabase client when fetching blocks", async () => {
    mocks.createContentService.mockReturnValue({
      getContentBlocksForPage: mocks.getContentBlocksForPage,
    });

    render(<ContentBlockGrid page="home" />);

    await screen.findByText("No content blocks found for this page.");
    expect(mocks.createContentService).toHaveBeenCalledWith(mocks.client);
    await waitFor(() => {
      expect(mocks.getContentBlocksForPage).toHaveBeenCalledWith("home", {
        includeUnpublished: false,
      });
    });
  });
});
