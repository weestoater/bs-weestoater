import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import packageJson from "../../../../package.json";
import { DEFAULT_FOOTER_TEXT } from "../../../../backend/index.js";
import { AppFooter } from "../../../components/global/AppFooter";
import { notifyFooterChanged } from "../../../utils/footer";

const mocks = vi.hoisted(() => ({ getSiteConfig: vi.fn() }));
vi.mock("../../../../backend/index.js", async (importOriginal) => {
  const { DEFAULT_FOOTER_TEXT } = await importOriginal<typeof import("../../../../backend/index.js")>();
  return {
    DEFAULT_FOOTER_TEXT,
    getSupabaseClient: () => ({}),
    createSiteConfigService: () => ({ getSiteConfig: mocks.getSiteConfig }),
  };
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getSiteConfig.mockResolvedValue({ footer_text: DEFAULT_FOOTER_TEXT });
});

describe("AppFooter", () => {
  it("uses the current year, package version and optional build number in the default", async () => {
    render(<AppFooter />);

    const footer = screen.getByRole("contentinfo");
    await waitFor(() => expect(mocks.getSiteConfig).toHaveBeenCalled());
    expect(footer).toHaveTextContent(`© 2002 - ${new Date().getFullYear()} · All rights reserved · weestoater v.${packageJson.version}`);
    expect(__BUILD_NUMBER__).toBe(process.env.CI_PIPELINE_IID ?? "");
    if (__BUILD_NUMBER__) {
      expect(footer).toHaveTextContent(`Build #${__BUILD_NUMBER__}`);
    } else {
      expect(footer).not.toHaveTextContent("Build #");
    }
  });

  it("renders configured formatting safely and updates after settings change", async () => {
    mocks.getSiteConfig.mockResolvedValueOnce({
      footer_text: '<strong style="color:red">Custom {{year}}</strong> <a href="javascript:alert(1)">unsafe</a><img src="https://example.test/image"><script>alert(1)</script>',
    });
    render(<AppFooter />);

    expect(await screen.findByText(`Custom ${new Date().getFullYear()}`)).toBeInTheDocument();
    expect(screen.getByText("unsafe")).not.toHaveAttribute("href");
    expect(screen.getByText(`Custom ${new Date().getFullYear()}`)).not.toHaveAttribute("style");
    expect(screen.getByRole("contentinfo").querySelector("img")).toBeNull();
    expect(screen.getByRole("contentinfo").querySelector("script")).toBeNull();

    act(() => notifyFooterChanged('Updated <a href="https://example.test">link</a>'));
    expect(await screen.findByRole("link", { name: "link" })).toHaveAttribute("href", "https://example.test");
    expect(screen.getByRole("contentinfo")).toHaveTextContent("Updated");
  });

  it("keeps the default and logs a failure when settings cannot be loaded", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.getSiteConfig.mockRejectedValue(new Error("network unavailable"));
    render(<AppFooter />);
    await waitFor(() => expect(log).toHaveBeenCalledWith("Failed to load footer settings:", expect.any(Error)));
    expect(screen.getByRole("contentinfo")).toHaveTextContent(`weestoater v.${packageJson.version}`);
    log.mockRestore();
  });

  it("does not let an older request overwrite a newer footer", async () => {
    let resolveOld!: (config: { footer_text: string }) => void;
    mocks.getSiteConfig
      .mockReturnValueOnce(new Promise((resolve) => { resolveOld = resolve; }));
    render(<AppFooter />);

    act(() => notifyFooterChanged("New footer"));
    expect(await screen.findByText("New footer")).toBeInTheDocument();
    await act(async () => resolveOld({ footer_text: "Old footer" }));
    expect(screen.getByRole("contentinfo")).toHaveTextContent("New footer");
  });
});
