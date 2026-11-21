import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { Header } from "../../patterns/appheader";
import { notifyNavigationChanged } from "../../utils/navigationEvents";

const mocks = vi.hoisted(() => ({ getNavigationItems: vi.fn(), getCategoryPages: vi.fn() }));
vi.mock("../../../backend/index.js", () => ({
  getSupabaseClient: () => ({}),
  createNavigationService: () => ({ getNavigationItems: mocks.getNavigationItems }),
}));
vi.mock("../../utils/categoryPages", () => ({ getCategoryPages: mocks.getCategoryPages }));
vi.mock("../../components/global/SettingsModal", () => ({ SettingsModal: () => null }));

const item = (id: string, label: string, path: string, parent_id: string | null, extra = {}) => ({
  id, label, path, parent_id, is_group: false, visible: true, order_index: 0,
  require_auth: false, external: false, new_window: false, ...extra,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getNavigationItems.mockResolvedValue([
    item("home", "Home", "/home", null),
    item("tech", "Tech", "", null, { is_group: true }),
    item("react", "React", "/react", "tech"),
    item("new", "Published topic", "/topics/new", "tech", { category_page_id: "published" }),
    item("draft", "Draft topic", "/topics/draft", "tech", { category_page_id: "draft" }),
    item("hidden-parent-child", "Orphan", "/orphan", "hidden-parent"),
  ]);
  mocks.getCategoryPages.mockResolvedValue([{ id: "published", slug: "new", is_builtin: false }]);
});

describe("grouped navigation", () => {
  test("opens groups with keyboard, filters unpublished links, and restores focus on Escape", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><Header /></MemoryRouter>);
    const tech = await screen.findByRole("button", { name: "Tech" });
    expect(tech).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("link", { name: "React" })).not.toBeInTheDocument();
    await user.click(tech);
    expect(tech).toHaveAttribute("aria-expanded", "true");
    await user.click(tech);
    expect(tech).toHaveAttribute("aria-expanded", "false");
    await user.click(tech);
    expect(screen.getByRole("link", { name: "React" })).toHaveAttribute("href", "/react");
    expect(screen.getByRole("link", { name: "Published topic" })).toBeInTheDocument();
    expect(screen.queryByText("Draft topic")).not.toBeInTheDocument();
    expect(screen.queryByText("Orphan")).not.toBeInTheDocument();
    await user.tab();
    await user.keyboard("{Escape}");
    expect(tech).toHaveFocus();
    expect(tech).toHaveAttribute("aria-expanded", "false");
  });

  test("supports desktop hover and closes when the pointer leaves", async () => {
    vi.mocked(window.matchMedia).mockReturnValueOnce({ matches: true } as MediaQueryList);
    render(<MemoryRouter><Header /></MemoryRouter>);
    const tech = await screen.findByRole("button", { name: "Tech" });
    fireEvent.mouseEnter(tech.closest("li")!);
    expect(tech).toHaveAttribute("aria-expanded", "true");
    fireEvent.mouseLeave(tech.closest("li")!);
    expect(tech).toHaveAttribute("aria-expanded", "false");
  });

  test("a click after hover keeps the menu open and a second click closes it", async () => {
    vi.mocked(window.matchMedia).mockReturnValueOnce({ matches: true } as MediaQueryList);
    render(<MemoryRouter><Header /></MemoryRouter>);
    const tech = await screen.findByRole("button", { name: "Tech" });
    fireEvent.mouseEnter(tech.closest("li")!);
    fireEvent.click(tech);
    expect(tech).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(tech);
    expect(tech).toHaveAttribute("aria-expanded", "false");
  });

  test("closes the mobile menu after choosing a child link", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><Header /></MemoryRouter>);
    const toggle = screen.getByRole("button", { name: "Toggle navigation" });
    const tech = await screen.findByRole("button", { name: "Tech" });
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    await user.click(tech);
    await user.click(screen.getByRole("link", { name: "React" }));
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  test("reports navigation loading failures instead of showing stale links", async () => {
    mocks.getNavigationItems.mockRejectedValueOnce(new Error("network error"));
    render(<MemoryRouter><Header /></MemoryRouter>);
    expect(await screen.findByRole("alert")).toHaveTextContent("Navigation could not be loaded");
    expect(screen.queryByRole("link", { name: "Home" })).not.toBeInTheDocument();
  });

  test("refreshes the menu after an admin change", async () => {
    render(<MemoryRouter><Header /></MemoryRouter>);
    await screen.findByRole("link", { name: "Home" });
    mocks.getNavigationItems.mockResolvedValue([item("about", "About", "/about", null)]);
    notifyNavigationChanged();
    expect(await screen.findByRole("link", { name: "About" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Home" })).not.toBeInTheDocument();
  });
});
