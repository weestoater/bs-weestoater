import { expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AdminDashboard } from "../../pages/admin/AdminDashboard";

vi.mock("../../hooks/useAuth", () => ({
  useAuth: () => ({ user: { email: "admin@example.test" }, signOut: vi.fn() }),
}));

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
