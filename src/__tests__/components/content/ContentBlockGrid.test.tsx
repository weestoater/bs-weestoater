import { act, render, screen, waitFor } from "@testing-library/react";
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

  it("ignores an obsolete request while a new page is loading", async () => {
    let rejectOld!: (reason: Error) => void;
    let resolveNew!: (value: never[]) => void;
    mocks.getContentBlocksForPage
      .mockImplementationOnce(() => new Promise((_, reject) => { rejectOld = reject; }))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveNew = resolve; }));
    mocks.createContentService.mockReturnValue({
      getContentBlocksForPage: mocks.getContentBlocksForPage,
    });

    const { rerender } = render(<ContentBlockGrid page="home" />);
    rerender(<ContentBlockGrid page="about" />);

    await act(async () => { rejectOld(new Error("obsolete failure")); });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    await act(async () => { resolveNew([]); });
    expect(screen.getByText("No content blocks found for this page.")).toBeInTheDocument();
  });

  it("uses the page as the category when published blocks have no category or page field", async () => {
    mocks.getContentBlocksForPage.mockResolvedValueOnce([
      {
        id: "about-block",
        title: "About block",
        content: "<p>Content</p>",
        grid_size: "col",
        metadata: { articleMeta: { author: "Author", tags: [], readingTime: 1 } },
      },
      {
        id: "custom-category",
        title: "Custom category block",
        content: "<p>Content</p>",
        grid_size: "col",
        metadata: { articleMeta: { category: "custom category", tags: [] } },
      },
    ]);
    mocks.createContentService.mockReturnValue({
      getContentBlocksForPage: mocks.getContentBlocksForPage,
    });

    render(<ContentBlockGrid page="about" />);

    expect(await screen.findByText("about")).toHaveClass("article-category");
    expect(screen.getByText("custom category")).toHaveClass("article-category");
    expect(screen.queryByText("content")).not.toBeInTheDocument();
  });
});
