import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import packageJson from "../../../../package.json";
import { AppFooter } from "../../../components/global/AppFooter";

describe("AppFooter", () => {
  it("shows the package version and GitLab build number when available", () => {
    render(<AppFooter />);

    const footer = screen.getByRole("contentinfo");
    expect(footer).toHaveTextContent(`weestoater v.${packageJson.version}`);

    if (__BUILD_NUMBER__) {
      expect(footer).toHaveTextContent(`Build #${__BUILD_NUMBER__}`);
    } else {
      expect(footer).not.toHaveTextContent("Build #");
    }
  });
});
