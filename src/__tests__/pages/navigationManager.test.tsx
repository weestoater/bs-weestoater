import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { NavigationManager } from "../../pages/admin/NavigationManager";

const mocks = vi.hoisted(() => ({
  getNavigationItems: vi.fn(),
  reorderNavigationItems: vi.fn(),
  deleteNavigationItem: vi.fn(),
  updateNavigationItem: vi.fn(),
}));
vi.mock("../../../backend/index.js", () => ({
  getSupabaseClient: () => ({}),
  createNavigationService: () => mocks,
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getNavigationItems.mockResolvedValue([
    { id: "home", label: "Home", path: "/home", parent_id: null, visible: true },
    { id: "tech", label: "Tech", path: "", parent_id: null, visible: true, is_group: true },
    { id: "agile", label: "Agile", path: "/agile", parent_id: "tech", visible: true },
    { id: "react", label: "React", path: "/react", parent_id: "tech", visible: true },
  ]);
  mocks.reorderNavigationItems.mockResolvedValue(true);
  mocks.deleteNavigationItem.mockResolvedValue(true);
  mocks.updateNavigationItem.mockResolvedValue(true);
});

afterEach(() => vi.restoreAllMocks());

test("reorders only siblings within the same group", async () => {
  render(<MemoryRouter><NavigationManager /></MemoryRouter>);
  const button = await screen.findByRole("button", { name: "Move React up" });
  await userEvent.click(button);
  await waitFor(() => expect(mocks.reorderNavigationItems).toHaveBeenCalledWith([
    { id: "react", order_index: 0 }, { id: "agile", order_index: 1 },
  ]));
});

test("confirms deletion of a group and reloads after deleting it", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  const dispatch = vi.spyOn(window, "dispatchEvent");
  const user = userEvent.setup();
  render(<MemoryRouter><NavigationManager /></MemoryRouter>);

  const deleteButton = await screen.findByRole("button", { name: "Delete Tech" });
  await user.click(deleteButton);
  expect(confirm).toHaveBeenCalledWith('Delete "Tech"? Its navigation links will also be deleted.');
  expect(mocks.deleteNavigationItem).not.toHaveBeenCalled();

  mocks.getNavigationItems.mockResolvedValueOnce([
    { id: "home", label: "Home", path: "/home", parent_id: null, visible: true },
  ]);
  await user.click(deleteButton);
  await waitFor(() => expect(mocks.deleteNavigationItem).toHaveBeenCalledWith("tech"));
  await waitFor(() => expect(screen.queryByText("Tech")).not.toBeInTheDocument());
  expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: "weestoater:navigation-changed" }));
});

test("changes visibility and reloads the updated item", async () => {
  const user = userEvent.setup();
  const dispatch = vi.spyOn(window, "dispatchEvent");
  render(<MemoryRouter><NavigationManager /></MemoryRouter>);

  const home = await screen.findByText("Home");
  const row = home.closest("tr");
  expect(row).not.toBeNull();
  mocks.getNavigationItems.mockResolvedValueOnce([
    { id: "home", label: "Home", path: "/home", parent_id: null, visible: false },
  ]);
  await user.click(within(row!).getByRole("button", { name: "Visible" }));
  await waitFor(() => expect(mocks.updateNavigationItem).toHaveBeenCalledWith("home", { visible: false }));
  expect(await screen.findByRole("button", { name: "Hidden" })).toBeInTheDocument();
  expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: "weestoater:navigation-changed" }));
});

test("reports a failed visibility update without announcing or reloading a change", async () => {
  mocks.updateNavigationItem.mockRejectedValue(new Error("Update failed"));
  const alert = vi.spyOn(window, "alert").mockImplementation(() => {});
  const dispatch = vi.spyOn(window, "dispatchEvent");
  const user = userEvent.setup();
  render(<MemoryRouter><NavigationManager /></MemoryRouter>);

  const home = await screen.findByText("Home");
  const row = home.closest("tr");
  expect(row).not.toBeNull();
  await user.click(within(row!).getByRole("button", { name: "Visible" }));
  expect(alert).toHaveBeenCalledWith("Failed to update navigation item: Update failed");
  expect(mocks.getNavigationItems).toHaveBeenCalledTimes(1);
  expect(dispatch).not.toHaveBeenCalledWith(expect.objectContaining({ type: "weestoater:navigation-changed" }));
});

test("reports a failed deletion without reloading navigation", async () => {
  mocks.deleteNavigationItem.mockRejectedValue(new Error("Delete failed"));
  vi.spyOn(window, "confirm").mockReturnValue(true);
  const alert = vi.spyOn(window, "alert").mockImplementation(() => {});
  render(<MemoryRouter><NavigationManager /></MemoryRouter>);

  await userEvent.click(await screen.findByRole("button", { name: "Delete Tech" }));
  expect(alert).toHaveBeenCalledWith("Failed to delete navigation item: Delete failed");
  expect(mocks.getNavigationItems).toHaveBeenCalledTimes(1);
  expect(screen.getByText("Tech")).toBeInTheDocument();
});

test("reports a failed reorder without reloading navigation", async () => {
  mocks.reorderNavigationItems.mockRejectedValue(new Error("Reorder failed"));
  const alert = vi.spyOn(window, "alert").mockImplementation(() => {});
  render(<MemoryRouter><NavigationManager /></MemoryRouter>);

  await userEvent.click(await screen.findByRole("button", { name: "Move React up" }));
  expect(alert).toHaveBeenCalledWith("Failed to reorder: Reorder failed");
  expect(mocks.getNavigationItems).toHaveBeenCalledTimes(1);
});

test("shows a navigation loading error rather than an editable list", async () => {
  mocks.getNavigationItems.mockRejectedValue(new Error("Load failed"));
  render(<MemoryRouter><NavigationManager /></MemoryRouter>);

  expect(await screen.findByRole("alert")).toHaveTextContent("Load failed");
  expect(screen.queryByRole("button", { name: "Delete Tech" })).not.toBeInTheDocument();
});
