import { StrictMode } from "react";
import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { A11yPage } from "../../pages/A11y";
import { AgilePage } from "../../pages/Agile";
import { ReactPage } from "../../pages/React";

const getArticles = vi.hoisted(() => vi.fn());

vi.mock("../../../backend/index.js", () => ({
  getSupabaseClient: () => ({}),
  createDatabaseService: () => ({ getArticles }),
}));

vi.mock("../../components/articles/ArticleCard", () => ({
  ArticleCard: ({ article }: { article: { title: string } }) => <p>{article.title}</p>,
}));

describe.each([
  ["accessibility", A11yPage],
  ["agile", AgilePage],
  ["react", ReactPage],
])("%s article page", (_, Page) => {
  beforeEach(() => {
    getArticles.mockReset();
  });

  it("ignores an older StrictMode response", async () => {
    let resolveOld!: (value: { id: string; title: string }[]) => void;
    getArticles
      .mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }))
      .mockResolvedValueOnce([{ id: "new", title: "Current article" }]);

    render(<StrictMode><Page /></StrictMode>);
    expect(await screen.findByText("Current article")).toBeInTheDocument();

    await act(async () => { resolveOld([{ id: "old", title: "Obsolete article" }]); });
    expect(screen.getByText("Current article")).toBeInTheDocument();
    expect(screen.queryByText("Obsolete article")).not.toBeInTheDocument();
  });
});
