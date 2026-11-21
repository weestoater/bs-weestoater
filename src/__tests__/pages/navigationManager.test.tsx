import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { NavigationManager } from "../../pages/admin/NavigationManager";

const mocks = vi.hoisted(() => ({ getNavigationItems: vi.fn(), reorderNavigationItems: vi.fn() }));
vi.mock("../../../backend/index.js", () => ({
  getSupabaseClient: () => ({}),
  createNavigationService: () => mocks,
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getNavigationItems.mockResolvedValue([
    { id: "home", label: "Home", path: "/home", parent_id: null, visible: true },
    { id: "tech", label: "Tech", path: "", parent_id: null, visible: true, is_group: true },
    { id: "agile", label: "Agile", path: "/agile", parent_id: "tech", visible: true },
    { id: "react", label: "React", path: "/react", parent_id: "tech", visible: true },
  ]);
  mocks.reorderNavigationItems.mockResolvedValue(true);
});

test("reorders only siblings within the same group", async () => {
  render(<MemoryRouter><NavigationManager /></MemoryRouter>);
  const button = await screen.findByRole("button", { name: "Move React up" });
  await userEvent.click(button);
  await waitFor(() => expect(mocks.reorderNavigationItems).toHaveBeenCalledWith([
    { id: "react", order_index: 0 }, { id: "agile", order_index: 1 },
  ]));
});
