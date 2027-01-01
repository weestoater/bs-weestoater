import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { ArticleEditor } from "../../pages/admin/ArticleEditor";

const mocks = vi.hoisted(() => ({
  createArticle: vi.fn().mockResolvedValue({}),
  navigate: vi.fn(),
}));

vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router-dom")>()),
  useNavigate: () => mocks.navigate,
  useParams: () => ({ id: "new" }),
}));

vi.mock("../../../backend/index.js", () => ({
  getSupabaseClient: vi.fn(),
  createDatabaseService: () => mocks,
}));

vi.mock("../../utils/useSEO", () => ({ useSEO: vi.fn() }));
vi.mock("../../hooks/useArticleCategories", () => ({
  useArticleCategories: () => ({ categories: ["React"], loading: false, error: null }),
}));
vi.mock("../../components/admin/ImageUpload", () => ({ ImageUpload: () => null }));
vi.mock("@tinymce/tinymce-react", () => ({
  Editor: ({ value, onEditorChange }: { value: string; onEditorChange: (value: string) => void }) => (
    <textarea aria-label="Article editor" value={value} onChange={(e) => onEditorChange(e.target.value)} />
  ),
}));

describe("ArticleEditor tags", () => {
  it("still saves tags added through the shared controls", async () => {
    render(<MemoryRouter><ArticleEditor /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText("Title *"), { target: { value: "Article" } });
    fireEvent.change(screen.getByLabelText(/Slug/), { target: { value: "article" } });
    fireEvent.change(screen.getAllByLabelText("Article editor")[1], { target: { value: "<p>Content</p>" } });
    fireEvent.change(screen.getByLabelText("Tags"), { target: { value: "react" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    fireEvent.click(screen.getByRole("button", { name: "Create Article" }));

    await waitFor(() => expect(mocks.createArticle).toHaveBeenCalledWith(
      expect.objectContaining({ tags: ["react"], reading_time: 1 }),
    ));
  });
});
