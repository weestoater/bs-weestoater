import { beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { CategoryPage } from "../../pages/CategoryPage";

const mocks = vi.hoisted(() => ({ getPublishedCategoryPage: vi.fn(), getArticles: vi.fn() }));
vi.mock("../../utils/categoryPages", () => ({ getPublishedCategoryPage: mocks.getPublishedCategoryPage }));
vi.mock("../../../backend/index.js", () => ({
  getSupabaseClient: () => ({}),
  createDatabaseService: () => ({ getArticles: mocks.getArticles }),
}));
vi.mock("../../components/articles/ArticleCard", () => ({
  ArticleCard: ({ article }: { article: { title: string } }) => <p>{article.title}</p>,
}));

function renderPage(path = "/topics/testing") {
  render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/topics/:slug" element={<CategoryPage />} /></Routes></MemoryRouter>);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getPublishedCategoryPage.mockResolvedValue({
    id: "1", name: "Testing", slug: "testing", title: "Testing guides", description: "Testing articles", is_builtin: false,
  });
  mocks.getArticles.mockResolvedValue([{ id: "article", title: "A useful article" }]);
});

describe("category page", () => {
  test("loads published articles for the selected category", async () => {
    renderPage();
    expect(await screen.findByRole("heading", { name: "Testing guides" })).toBeInTheDocument();
    expect(screen.getByText("A useful article")).toBeInTheDocument();
    expect(mocks.getArticles).toHaveBeenCalledWith({ category: "Testing" });
  });

  test("shows not found for a draft or unknown category", async () => {
    mocks.getPublishedCategoryPage.mockResolvedValue(null);
    renderPage();
    expect(await screen.findByText("404 - Page Not Found")).toBeInTheDocument();
    expect(mocks.getArticles).not.toHaveBeenCalled();
  });
});
