import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContentBlockEditor } from "../../pages/admin/ContentBlockEditor";
import { ContentBlock } from "../../components/content/ContentBlock";
import type { ContentBlock as ContentBlockType } from "../../types/weecms";

const mocks = vi.hoisted(() => ({
  id: "new",
  navigate: vi.fn(),
  getContentBlockById: vi.fn(),
  createContentBlock: vi.fn(),
  updateContentBlock: vi.fn(),
}));

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router-dom")>()),
  useNavigate: () => mocks.navigate,
  useParams: () => ({ id: mocks.id }),
}));

vi.mock("../../../backend/index.js", () => ({
  getSupabaseClient: vi.fn(),
  createContentService: () => mocks,
}));

vi.mock("../../utils/useSEO", () => ({ useSEO: vi.fn() }));
vi.mock("@tinymce/tinymce-react", () => ({
  Editor: ({ value, onEditorChange }: { value: string; onEditorChange: (value: string) => void }) => (
    <textarea aria-label="Content editor" value={value} onChange={(e) => onEditorChange(e.target.value)} />
  ),
}));

const existingBlock: ContentBlockType = {
  id: "block-1",
  slug: "existing",
  title: "Existing block",
  content: "<p>Existing content</p>",
  page: "home",
  content_type: "card",
  order_index: 0,
  grid_size: "col",
  published: true,
  metadata: {
    customSetting: "keep me",
    articleMeta: {
      author: "Original author",
      tags: ["existing", "remove"],
      readingTime: 9,
      category: "home",
      customField: "keep this too",
    },
  },
  created_at: "",
  updated_at: "",
};

const renderEditor = () => render(<MemoryRouter><ContentBlockEditor /></MemoryRouter>);

describe("ContentBlockEditor metadata", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.id = "new";
    mocks.createContentBlock.mockResolvedValue({});
    mocks.updateContentBlock.mockResolvedValue({});
  });

  it("saves and displays author, tags and calculated reading time for a new block", async () => {
    const { unmount } = renderEditor();
    fireEvent.change(screen.getByLabelText("Title *"), { target: { value: "New block" } });
    fireEvent.change(screen.getByLabelText(/Slug/), { target: { value: "new-block" } });
    fireEvent.change(screen.getByLabelText("Content editor"), { target: { value: "<p>One two three</p>" } });
    fireEvent.change(screen.getByLabelText("Author"), { target: { value: "New author" } });
    fireEvent.change(screen.getByLabelText("Tags"), { target: { value: " react " } });
    fireEvent.keyDown(screen.getByLabelText("Tags"), { key: "Enter" });
    fireEvent.change(screen.getByLabelText("Tags"), { target: { value: "react" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    fireEvent.click(screen.getByRole("button", { name: "Create Content Block" }));

    await waitFor(() => expect(mocks.createContentBlock).toHaveBeenCalledOnce());
    const saved = mocks.createContentBlock.mock.calls[0][0];
    expect(saved.metadata.articleMeta).toEqual({ author: "New author", tags: ["react"], readingTime: 1 });
    expect(mocks.navigate).toHaveBeenCalledWith("/admin/content-blocks");

    unmount();
    render(<ContentBlock block={saved} />);
    expect(screen.getByText("New author")).toBeInTheDocument();
    expect(screen.getByText("1 min read")).toBeInTheDocument();
    expect(screen.getByText("react")).toBeInTheDocument();
  });

  it("loads existing values, updates tags and preserves unrelated metadata", async () => {
    mocks.id = "block-1";
    mocks.getContentBlockById.mockResolvedValue(existingBlock);
    renderEditor();

    expect(await screen.findByDisplayValue("Original author")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Author"), { target: { value: "Updated author" } });
    fireEvent.click(screen.getByRole("button", { name: "Remove tag remove" }));
    fireEvent.change(screen.getByLabelText("Tags"), { target: { value: "new" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    fireEvent.click(screen.getByRole("button", { name: "Update Content Block" }));

    await waitFor(() => expect(mocks.updateContentBlock).toHaveBeenCalledOnce());
    expect(mocks.updateContentBlock).toHaveBeenCalledWith("block-1", expect.objectContaining({
      metadata: {
        customSetting: "keep me",
        articleMeta: {
          author: "Updated author",
          tags: ["existing", "new"],
          readingTime: 1,
          category: "home",
          customField: "keep this too",
        },
      },
    }));
  });

  it("adds metadata to older blocks without overwriting other settings", async () => {
    mocks.id = "block-1";
    mocks.getContentBlockById.mockResolvedValue({ ...existingBlock, metadata: { customSetting: true } });
    renderEditor();

    expect(await screen.findByDisplayValue("Ian Burrett")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Update Content Block" }));

    await waitFor(() => expect(mocks.updateContentBlock).toHaveBeenCalledOnce());
    expect(mocks.updateContentBlock.mock.calls[0][1].metadata).toEqual({
      customSetting: true,
      articleMeta: { author: "Ian Burrett", tags: [], readingTime: 1 },
    });
  });

  it("does not replace a calculated zero-minute reading time with the default", () => {
    render(<ContentBlock block={{
      ...existingBlock,
      metadata: { articleMeta: { author: "Author", tags: [], readingTime: 0 } },
    }} />);
    expect(screen.getByText("0 min read")).toBeInTheDocument();
  });
});
