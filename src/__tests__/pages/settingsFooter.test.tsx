import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { DEFAULT_FOOTER_TEXT } from "../../../backend/index.js";
import { AppFooter } from "../../components/global/AppFooter";
import { SettingsManager } from "../../pages/admin/SettingsManager";

const mocks = vi.hoisted(() => ({ getSiteConfig: vi.fn(), updateSiteConfig: vi.fn() }));
vi.mock("../../../backend/index.js", async (importOriginal) => {
  const { DEFAULT_FOOTER_TEXT } = await importOriginal<typeof import("../../../backend/index.js")>();
  return {
    DEFAULT_FOOTER_TEXT,
    getSupabaseClient: () => ({}),
    createSiteConfigService: () => mocks,
  };
});
vi.mock("../../hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: "admin-id" } }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  let config = {
    id: "config-id", site_name: "weestoater", default_theme: "light",
    social_links: {}, allowed_themes: ["light"], enable_search: false,
    enable_comments: false, maintenance_mode: false, footer_links: [],
    footer_text: DEFAULT_FOOTER_TEXT, updated_at: "",
  };
  mocks.getSiteConfig.mockImplementation(async () => config);
  mocks.updateSiteConfig.mockImplementation(async (updates) => {
    config = updates;
    return config;
  });
});

test("saves footer settings and refreshes the mounted public footer", async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><SettingsManager /><AppFooter /></MemoryRouter>);
  await user.click(await screen.findByRole("button", { name: "Footer" }));

  const input = screen.getByLabelText("Footer Text");
  expect(input).toHaveValue(DEFAULT_FOOTER_TEXT);
  await user.clear(input);
  await user.type(input, "Updated footer");
  await user.click(screen.getByRole("button", { name: "Save Settings" }));

  await waitFor(() => expect(mocks.updateSiteConfig).toHaveBeenCalledWith(
    expect.objectContaining({ footer_text: "Updated footer" }), "admin-id",
  ));
  await waitFor(() => expect(within(screen.getByRole("contentinfo")).getByText("Updated footer")).toBeInTheDocument());
  expect(screen.getByRole("alert")).toHaveTextContent("Settings saved successfully");
});

test("saving a blank footer restores the default", async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><SettingsManager /></MemoryRouter>);
  await user.click(await screen.findByRole("button", { name: "Footer" }));
  await user.clear(screen.getByLabelText("Footer Text"));
  await user.click(screen.getByRole("button", { name: "Save Settings" }));

  await waitFor(() => expect(mocks.updateSiteConfig).toHaveBeenCalledWith(
    expect.objectContaining({ footer_text: DEFAULT_FOOTER_TEXT }), "admin-id",
  ));
  expect(screen.getByLabelText("Footer Text")).toHaveValue(DEFAULT_FOOTER_TEXT);
});

test("does not update the public footer when saving fails", async () => {
  mocks.updateSiteConfig.mockRejectedValue(new Error("Save failed"));
  const user = userEvent.setup();
  render(<MemoryRouter><SettingsManager /><AppFooter /></MemoryRouter>);
  await user.click(await screen.findByRole("button", { name: "Footer" }));
  await user.clear(screen.getByLabelText("Footer Text"));
  await user.type(screen.getByLabelText("Footer Text"), "Unsaved footer");
  await user.click(screen.getByRole("button", { name: "Save Settings" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Save failed");
  expect(screen.getByRole("contentinfo")).not.toHaveTextContent("Unsaved footer");
});

test("saves general settings for the signed-in administrator", async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><SettingsManager /></MemoryRouter>);

  const siteName = await screen.findByLabelText("Site Name *");
  await user.clear(siteName);
  await user.type(siteName, "New site name");
  await user.selectOptions(screen.getByLabelText("Default Theme"), "dark");
  await user.click(screen.getByRole("button", { name: "Save Settings" }));

  await waitFor(() => expect(mocks.updateSiteConfig).toHaveBeenCalledWith(
    expect.objectContaining({ site_name: "New site name", default_theme: "dark" }), "admin-id",
  ));
  expect(await screen.findByRole("alert")).toHaveTextContent("Settings saved successfully");
});

test("does not offer saving when no configuration exists", async () => {
  mocks.getSiteConfig.mockResolvedValue(null);
  render(<MemoryRouter><SettingsManager /></MemoryRouter>);

  expect(await screen.findByText(/No configuration found/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Save Settings" })).not.toBeInTheDocument();
  expect(mocks.updateSiteConfig).not.toHaveBeenCalled();
});
