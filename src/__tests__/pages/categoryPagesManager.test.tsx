import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { CategoryPagesManager } from "../../pages/admin/CategoryPagesManager";

const mocks = vi.hoisted(() => ({
  getCategoryPages: vi.fn(), getNavigationItems: vi.fn(), rpc: vi.fn(),
  update: vi.fn(), eq: vi.fn(), select: vi.fn(), single: vi.fn(),
}));
vi.mock("../../utils/categoryPages", () => ({ getCategoryPages: mocks.getCategoryPages }));
vi.mock("../../../backend/index.js", () => ({
  getSupabaseClient: () => ({ rpc: mocks.rpc, from: () => ({ update: mocks.update }) }),
  createNavigationService: () => ({ getNavigationItems: mocks.getNavigationItems }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCategoryPages.mockResolvedValue([]);
  mocks.getNavigationItems.mockResolvedValue([{ id: "tech-id", label: "Tech", is_group: true, parent_id: null }]);
  mocks.rpc.mockResolvedValue({ error: null });
  mocks.update.mockReturnValue({ eq: mocks.eq });
  mocks.eq.mockReturnValue({ select: mocks.select });
  mocks.select.mockReturnValue({ single: mocks.single });
  mocks.single.mockResolvedValue({ data: { id: "page-id" }, error: null });
});

describe("category page administration", () => {
  test("lists existing built-in pages without offering edits that would not affect them", async () => {
    mocks.getCategoryPages.mockResolvedValue([
      { id: "react", name: "React", slug: "react", title: "React", description: "", published: true, publish_at: null, is_builtin: true },
      { id: "testing", name: "Testing", slug: "testing", title: "Testing guides", description: "", published: false, publish_at: null, is_builtin: false },
    ]);
    render(<MemoryRouter><CategoryPagesManager /></MemoryRouter>);

    const builtIn = (await screen.findByText("React")).closest("li");
    expect(builtIn).toHaveTextContent("Existing page");
    expect(within(builtIn!).queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText(/Existing pages keep their original layouts and URLs/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Articles" })).toHaveAttribute("href", "/admin/articles");
    expect(screen.getByRole("link", { name: "Navigation" })).toHaveAttribute("href", "/admin/navigation");
    expect(screen.getByRole("button", { name: "Edit Testing guides" })).toBeInTheDocument();
  });

  test("creates the category, page and navigation link together with scheduling", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><CategoryPagesManager /></MemoryRouter>);
    await screen.findByRole("heading", { name: "Create category page" });
    await user.type(screen.getByLabelText("Article category name"), "Testing");
    await user.type(screen.getByLabelText("URL slug"), "testing");
    await user.type(screen.getByLabelText("Page title"), "Testing guides");
    await user.selectOptions(screen.getByLabelText("Navigation group"), "tech-id");
    await user.click(screen.getByLabelText("Publish page"));
    fireEvent.change(screen.getByLabelText("Publish at (optional, local time)"), { target: { value: "2030-01-02T10:30" } });
    await user.click(screen.getByRole("button", { name: "Save page" }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith("create_category_page", {
      category_name: "Testing", page_slug: "testing", page_title: "Testing guides", page_description: "",
      page_published: true, page_publish_at: new Date("2030-01-02T10:30").toISOString(), nav_parent_id: "tech-id",
    }));
    expect(await screen.findByRole("status")).toHaveTextContent("Category page saved");
  });

  test("surfaces errors without claiming a page was saved", async () => {
    mocks.rpc.mockResolvedValue({ error: new Error("Category already exists") });
    const user = userEvent.setup();
    render(<MemoryRouter><CategoryPagesManager /></MemoryRouter>);
    await screen.findByRole("heading", { name: "Create category page" });
    await user.type(screen.getByLabelText("Article category name"), "Testing");
    await user.type(screen.getByLabelText("URL slug"), "testing");
    await user.type(screen.getByLabelText("Page title"), "Testing");
    await user.click(screen.getByRole("button", { name: "Save page" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Category already exists");
    expect(screen.queryByText("Category page saved.")).not.toBeInTheDocument();
  });

  test("edits and publishes an existing draft without changing its category or URL", async () => {
    mocks.getCategoryPages.mockResolvedValue([{
      id: "page-id", name: "Testing", slug: "testing", title: "Testing guides",
      description: "", published: false, publish_at: null, is_builtin: false,
    }]);
    const user = userEvent.setup();
    render(<MemoryRouter><CategoryPagesManager /></MemoryRouter>);
    await user.click(await screen.findByRole("button", { name: "Edit Testing guides" }));
    expect(screen.getByLabelText("Article category name")).toBeDisabled();
    expect(screen.getByLabelText("URL slug")).toBeDisabled();
    await user.click(screen.getByLabelText("Publish page"));
    await user.click(screen.getByRole("button", { name: "Save page" }));
    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({
      title: "Testing guides", description: "", published: true, publish_at: null,
    }));
    expect(mocks.eq).toHaveBeenCalledWith("id", "page-id");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
