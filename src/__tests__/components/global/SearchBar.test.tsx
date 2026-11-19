import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SearchBar } from "../../../components/global/SearchBar";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
}));

vi.mock("react-router-dom", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("react-router-dom")>();
  return { ...actual, useNavigate: () => mocks.navigate };
});

describe("SearchBar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not show results for short or unmatched queries", () => {
    render(<SearchBar />);
    const input = screen.getByRole("searchbox", { name: "Search site content" });

    fireEvent.change(input, { target: { value: "a" } });
    expect(screen.queryByRole("list")).not.toBeInTheDocument();

    fireEvent.change(input, { target: { value: "zzzz" } });
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("searches titles, excerpts, and sections without regard to case", () => {
    render(<SearchBar />);
    const input = screen.getByRole("searchbox", { name: "Search site content" });

    fireEvent.change(input, { target: { value: "fOoTbAlL" } });
    expect(screen.getAllByText("Football")).toHaveLength(2);
    expect(screen.getByText("Motherwell FC")).toBeInTheDocument();

    fireEvent.change(input, { target: { value: "outdoor" } });
    expect(screen.getAllByText("Landie")).toHaveLength(2);

    fireEvent.change(input, { target: { value: "navigation" } });
    expect(screen.getByText("Home")).toBeInTheDocument();
  });

  it("reopens results on focus and closes them on outside click", () => {
    render(<SearchBar />);
    const input = screen.getByRole("searchbox", { name: "Search site content" });
    fireEvent.change(input, { target: { value: "react" } });
    expect(screen.getByRole("list")).toBeInTheDocument();

    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("list")).not.toBeInTheDocument();

    fireEvent.focus(input);
    expect(screen.getByRole("list")).toBeInTheDocument();
  });

  it("navigates to a selected result and clears the query", () => {
    render(<SearchBar />);
    const input = screen.getByRole("searchbox", { name: "Search site content" });
    fireEvent.change(input, { target: { value: "css shapes" } });
    fireEvent.click(screen.getByText("CSS Shapes"));

    expect(mocks.navigate).toHaveBeenCalledWith("/about#shapes");
    expect(input).toHaveValue("");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("clears the query and results when Escape is pressed", () => {
    render(<SearchBar />);
    const input = screen.getByRole("searchbox", { name: "Search site content" });
    fireEvent.change(input, { target: { value: "football" } });
    fireEvent.keyDown(input, { key: "Escape" });

    expect(input).toHaveValue("");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
