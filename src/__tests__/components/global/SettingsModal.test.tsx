import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SettingsModal } from "../../../components/global/SettingsModal";

describe("SettingsModal", () => {
  const mockToggle = vi.fn();
  const mockOnThemeChange = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
    document.documentElement.removeAttribute("data-high-contrast");
    document.documentElement.style.removeProperty("--user-font");
    document.documentElement.style.removeProperty("--user-font-size");
    vi.clearAllMocks();
  });

  it("renders the modal when open", () => {
    render(
      <SettingsModal
        isOpen={true}
        toggle={mockToggle}
        onThemeChange={mockOnThemeChange}
      />,
    );

    expect(screen.getByText("Settings")).toBeInTheDocument();
    expect(screen.getByText("Font")).toBeInTheDocument();
    expect(screen.getByText("Text Size")).toBeInTheDocument();
    expect(screen.getByText("Theme")).toBeInTheDocument();
  });

  it("displays all font options", () => {
    render(
      <SettingsModal
        isOpen={true}
        toggle={mockToggle}
        onThemeChange={mockOnThemeChange}
      />,
    );

    const buttons = screen.getAllByText("Default");
    expect(buttons.length).toBeGreaterThan(0);
    expect(screen.getByText("Calibri")).toBeInTheDocument();
    expect(screen.getByText("Ubuntu")).toBeInTheDocument();
    expect(screen.getByText("Dyslexic")).toBeInTheDocument();
  });

  it("displays all font size options", () => {
    render(
      <SettingsModal
        isOpen={true}
        toggle={mockToggle}
        onThemeChange={mockOnThemeChange}
      />,
    );

    expect(screen.getByText("Smaller")).toBeInTheDocument();
    const defaultButtons = screen.getAllByText("Default");
    expect(defaultButtons.length).toBeGreaterThan(0);
    expect(screen.getByText("Larger")).toBeInTheDocument();
    expect(screen.getByText("Huge")).toBeInTheDocument();
  });

  it("changes font when selected", () => {
    render(
      <SettingsModal
        isOpen={true}
        toggle={mockToggle}
        onThemeChange={mockOnThemeChange}
      />,
    );

    const dyslexicButton = screen.getByText("Dyslexic");
    fireEvent.click(dyslexicButton);

    expect(dyslexicButton).toHaveAttribute("aria-pressed", "true");
  });

  it("changes font size when selected", () => {
    render(
      <SettingsModal
        isOpen={true}
        toggle={mockToggle}
        onThemeChange={mockOnThemeChange}
      />,
    );

    const largerButton = screen.getByText("Larger");
    fireEvent.click(largerButton);

    expect(largerButton).toHaveAttribute("aria-pressed", "true");
  });

  it("shows theme switcher component", () => {
    render(
      <SettingsModal
        isOpen={true}
        toggle={mockToggle}
        onThemeChange={mockOnThemeChange}
      />,
    );

    expect(screen.getByText("Light")).toBeInTheDocument();
    expect(screen.getByText("Dark")).toBeInTheDocument();
    expect(screen.getByText("High Contrast")).toBeInTheDocument();
    expect(screen.getByText("GOV.UK")).toBeInTheDocument();
  });

  it("resets to defaults when reset button is clicked", () => {
    render(
      <SettingsModal
        isOpen={true}
        toggle={mockToggle}
        onThemeChange={mockOnThemeChange}
      />,
    );

    const resetButton = screen.getByText("Reset to defaults");
    fireEvent.click(resetButton);

    expect(mockOnThemeChange).toHaveBeenCalledWith("light");
  });

  it("calls toggle when Done button is clicked", () => {
    render(
      <SettingsModal
        isOpen={true}
        toggle={mockToggle}
        onThemeChange={mockOnThemeChange}
      />,
    );

    const doneButton = screen.getByText("Done");
    fireEvent.click(doneButton);

    expect(mockToggle).toHaveBeenCalled();
  });

  it("displays info message about auto-save", () => {
    render(
      <SettingsModal
        isOpen={true}
        toggle={mockToggle}
        onThemeChange={mockOnThemeChange}
      />,
    );

    expect(
      screen.getByText(/Settings are saved automatically/i),
    ).toBeInTheDocument();
  });

  it("shows high contrast option", () => {
    render(
      <SettingsModal
        isOpen={true}
        toggle={mockToggle}
        onThemeChange={mockOnThemeChange}
      />,
    );

    // High contrast radio button should be visible
    expect(screen.getByLabelText(/High Contrast/i)).toBeInTheDocument();
  });

  it("shows GOV.UK theme option", () => {
    render(
      <SettingsModal
        isOpen={true}
        toggle={mockToggle}
        onThemeChange={mockOnThemeChange}
      />,
    );

    // GOV.UK radio button should be visible
    expect(screen.getByLabelText(/GOV.UK/i)).toBeInTheDocument();
  });

  it("restores saved settings and applies them to the document", () => {
    localStorage.setItem(
      "weestoater:settings",
      JSON.stringify({
        font: "calibri",
        fontSize: "large",
        theme: "gov-uk",
      }),
    );

    render(
      <SettingsModal
        isOpen
        toggle={mockToggle}
        onThemeChange={mockOnThemeChange}
      />,
    );

    expect(screen.getByRole("button", { name: "Calibri" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Larger" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByLabelText("GOV.UK")).toBeChecked();
    expect(document.documentElement.style.getPropertyValue("--user-font")).toBe(
      "Calibri, 'Segoe UI', sans-serif",
    );
    expect(
      document.documentElement.style.getPropertyValue("--user-font-size"),
    ).toBe("1.2rem");
    expect(document.documentElement).toHaveAttribute("data-theme", "gov-uk");
    expect(document.documentElement).not.toHaveAttribute("data-high-contrast");
  });

  it("falls back to defaults when stored settings are invalid JSON", () => {
    localStorage.setItem("weestoater:settings", "{invalid");

    render(
      <SettingsModal
        isOpen
        toggle={mockToggle}
        onThemeChange={mockOnThemeChange}
      />,
    );

    expect(screen.getAllByRole("button", { name: "Default" })[0]).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByLabelText("Light")).toBeChecked();
    expect(localStorage.getItem("weestoater:settings")).toContain(
      '"theme":"light"',
    );
  });

  it("applies every font and text-size option and updates themes", () => {
    render(
      <SettingsModal
        isOpen
        toggle={mockToggle}
        onThemeChange={mockOnThemeChange}
      />,
    );

    for (const font of ["Calibri", "Ubuntu", "Dyslexic", "Default"]) {
      const button = screen.getAllByRole("button", { name: font })[0];
      fireEvent.click(button);
      expect(button).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    }

    for (const size of ["Smaller", "Larger", "Huge", "Default"]) {
      const buttons = screen.getAllByRole("button", { name: size });
      fireEvent.click(buttons[buttons.length - 1]);
      expect(buttons[buttons.length - 1]).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    }

    fireEvent.click(screen.getByLabelText("High Contrast"));
    expect(mockOnThemeChange).toHaveBeenLastCalledWith("high-contrast");
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(document.documentElement).toHaveAttribute(
      "data-high-contrast",
      "true",
    );

    fireEvent.click(screen.getByLabelText("GOV.UK"));
    expect(mockOnThemeChange).toHaveBeenLastCalledWith("gov-uk");
    expect(document.documentElement).toHaveAttribute("data-theme", "gov-uk");
    expect(document.documentElement).not.toHaveAttribute("data-high-contrast");
  });
});
