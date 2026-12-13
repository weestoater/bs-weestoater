import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { AdminDashboard } from "../../pages/admin/AdminDashboard";

const mocks = vi.hoisted(() => ({ signOut: vi.fn() }));
vi.mock("../../hooks/useAuth", () => ({
  useAuth: () => ({ user: { email: "admin@example.test" }, signOut: mocks.signOut }),
}));

beforeEach(() => {
  vi.resetAllMocks();
});

test("category pages has its own dashboard card alongside articles", () => {
  render(<MemoryRouter><AdminDashboard /></MemoryRouter>);

  const articlesCard = screen.getByRole("heading", { name: "Articles" }).closest<HTMLElement>(".card");
  const categoryCard = screen.getByRole("heading", { name: "Category Pages" }).closest<HTMLElement>(".card");

  expect(articlesCard).not.toContainElement(categoryCard);
  expect(categoryCard?.parentElement?.parentElement).toBe(articlesCard?.parentElement?.parentElement);
  expect(screen.getByRole("link", { name: "Manage Category Pages" })).toHaveAttribute("href", "/admin/category-pages");
});

test("management cards appear in alphabetical order", () => {
  render(<MemoryRouter><AdminDashboard /></MemoryRouter>);

  const grid = screen.getByRole("link", { name: "Manage Articles" }).closest(".row");
  expect(grid).not.toBeNull();
  const titles = Array.from(grid!.querySelectorAll(".card-title"), (title) => title.textContent?.trim());
  expect(titles).toEqual([
    "Articles", "Books", "Category Pages", "Content Blocks", "Football",
    "Media", "Navigation", "Settings", "Slimming World", "Strava",
  ]);
});

test("management links lead to their respective admin pages", () => {
  render(<MemoryRouter><AdminDashboard /></MemoryRouter>);

  for (const [name, path] of [
    ["Manage Articles", "/admin/articles"],
    ["Manage Books", "/admin/books"],
    ["Manage Category Pages", "/admin/category-pages"],
    ["Manage Content", "/admin/content-blocks"],
    ["Manage Matches", "/admin/football"],
    ["Manage Media", "/admin/media"],
    ["Manage Navigation", "/admin/navigation"],
    ["Manage Settings", "/admin/settings"],
    ["Manage Weigh-Ins", "/admin/slimming-world"],
    ["Sync Strava", "/admin/strava"],
  ]) {
    expect(screen.getByRole("link", { name })).toHaveAttribute("href", path);
  }
});

test("waits for sign-out before returning to the site", async () => {
  let finishSignOut!: (value: { error: null }) => void;
  mocks.signOut.mockReturnValue(new Promise((resolve) => { finishSignOut = resolve; }));
  window.location.hash = "admin";
  render(<MemoryRouter><AdminDashboard /></MemoryRouter>);

  expect(screen.getByText("admin@example.test")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Sign Out" }));
  expect(mocks.signOut).toHaveBeenCalledOnce();
  expect(window.location.hash).toBe("#admin");

  finishSignOut({ error: null });
  await waitFor(() => expect(window.location.hash).toBe(""));
});
