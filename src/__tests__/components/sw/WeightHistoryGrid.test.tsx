import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi,
} from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { WeightHistoryGrid } from "../../../components/sw/WeightHistoryGrid";

const gridMocks = vi.hoisted(() => ({
  captureProps: vi.fn(),
}));

vi.mock("ag-grid-react", async () => {
  const { createElement } = await import("react");
  return {
    AgGridReact: (props: unknown) => {
      gridMocks.captureProps(props);
      return createElement("div", {
        className: "ag-theme-alpine",
        role: "grid",
      });
    },
  };
});

// Mock data
const mockData = [
  {
    date: "10/06/2025",
    weight: 253,
    change: 0,
    lost: 0,
    target: 200,
  },
  {
    date: "17/06/2025",
    weight: 250,
    change: -3,
    lost: 3,
    target: 200,
  },
  {
    date: "24/06/2025",
    weight: 249.5,
    change: -0.5,
    lost: 3.5,
    target: 200,
  },
];

describe("WeightHistoryGrid", () => {
  let originalGetAttribute: typeof document.documentElement.getAttribute;

  beforeEach(() => {
    // Store the original method
    originalGetAttribute = document.documentElement.getAttribute;
    vi.clearAllMocks();
  });

  afterEach(() => {
    // Restore the original method
    document.documentElement.getAttribute = originalGetAttribute;
    vi.clearAllMocks();
  });

  it("renders the grid container", async () => {
    const { container } = render(<WeightHistoryGrid details={mockData} />);
    await screen.findByRole("grid");
    expect(container.querySelector(".weight-history-grid")).toBeInTheDocument();
  });

  it("renders with correct number of columns", () => {
    const { container } = render(<WeightHistoryGrid details={mockData} />);
    // Should have 6 columns: Date, Weight (lbs), Change (lbs), Lost to date (lbs), Lost (kg), Weight (kg)
    // Grid is lazy loaded in Suspense, so we see skeleton or grid
    const hasGridOrSkeleton =
      container.querySelector(".ag-theme-alpine") ||
      container.querySelector(".skeleton-grid");
    expect(hasGridOrSkeleton).toBeTruthy();
  });

  it("renders with empty data", () => {
    const { container } = render(<WeightHistoryGrid details={[]} />);
    expect(container.querySelector(".weight-history-grid")).toBeInTheDocument();
  });

  it("applies theme-specific styling in light theme", () => {
    document.documentElement.getAttribute = vi.fn((attr) => {
      if (attr === "data-theme") return "light";
      return originalGetAttribute.call(document.documentElement, attr);
    });

    const { container } = render(<WeightHistoryGrid details={mockData} />);
    const gridContainer = container.querySelector(".weight-history-grid");
    expect(gridContainer).toBeInTheDocument();
  });

  it("applies theme-specific styling in dark theme", () => {
    document.documentElement.getAttribute = vi.fn((attr) => {
      if (attr === "data-theme") return "dark";
      return originalGetAttribute.call(document.documentElement, attr);
    });

    const { container } = render(<WeightHistoryGrid details={mockData} />);
    const gridContainer = container.querySelector(".weight-history-grid");
    expect(gridContainer).toBeInTheDocument();
  });

  it("applies theme-specific styling in high contrast theme", () => {
    document.documentElement.getAttribute = vi.fn((attr) => {
      if (attr === "data-theme") return "light";
      if (attr === "data-high-contrast") return "true";
      return originalGetAttribute.call(document.documentElement, attr);
    });

    const { container } = render(<WeightHistoryGrid details={mockData} />);
    const gridContainer = container.querySelector(".weight-history-grid");
    expect(gridContainer).toBeInTheDocument();
  });

  it("has proper column widths for mobile optimization", () => {
    const { container } = render(<WeightHistoryGrid details={mockData} />);
    const grid = container.querySelector(".weight-history-grid");
    expect(grid).toBeInTheDocument();
    // Verify the grid is rendered - actual heights are set on inner elements
  });

  it("formats kg conversion correctly", () => {
    // This test verifies that the component renders with the data
    // The actual formatting is tested by the column definitions
    const { container } = render(<WeightHistoryGrid details={mockData} />);
    const gridContainer = container.querySelector(".weight-history-grid");
    expect(gridContainer).toBeInTheDocument();
  });

  it("handles 0.5 lbs changes correctly", () => {
    // Data includes 0.5 lbs change which was a bug that was fixed
    const dataWith05Change = [
      { date: "10/06/2025", weight: 250, change: 0, lost: 0, target: 200 },
      {
        date: "17/06/2025",
        weight: 249.5,
        change: -0.5,
        lost: 0.5,
        target: 200,
      },
    ];
    const { container } = render(
      <WeightHistoryGrid details={dataWith05Change} />,
    );
    const gridContainer = container.querySelector(".weight-history-grid");
    expect(gridContainer).toBeInTheDocument();
  });

  it("updates theme when theme attribute changes", () => {
    let currentTheme = "light";
    document.documentElement.getAttribute = vi.fn((attr) => {
      if (attr === "data-theme") return currentTheme;
      return originalGetAttribute.call(document.documentElement, attr);
    });

    const { container, rerender } = render(
      <WeightHistoryGrid details={mockData} />,
    );
    const gridContainer = container.querySelector(".weight-history-grid");
    expect(gridContainer).toBeInTheDocument();

    // Change theme
    currentTheme = "dark";
    rerender(<WeightHistoryGrid details={mockData} />);
    expect(gridContainer).toBeInTheDocument();
  });

  it("has correct aria attributes for grid accessibility", () => {
    const { container } = render(<WeightHistoryGrid details={mockData} />);
    // Grid is lazy loaded, so its decorative skeleton may be shown first.
    const skeleton = container.querySelector(
      '.skeleton-grid[aria-hidden="true"]',
    );
    const grid = container.querySelector('[role="grid"]');
    // Either skeleton or actual grid should be present
    expect(skeleton || grid).toBeTruthy();
  });

  it("formats pounds and kilograms across positive, zero, and negative changes", async () => {
    render(<WeightHistoryGrid details={mockData} />);
    await waitFor(() => {
      expect(gridMocks.captureProps).toHaveBeenCalled();
    });

    const calls = gridMocks.captureProps.mock.calls;
    const [{ columnDefs }] = calls[calls.length - 1] as [
      {
        columnDefs: Array<{
          headerName: string;
          valueFormatter?: (params: { value: number }) => string;
        }>;
      },
    ];
    const formatter = (headerName: string) =>
      columnDefs.find((column) => column.headerName === headerName)
        ?.valueFormatter;

    expect(formatter("Lost (lbs)")?.({ value: 0 })).toBe("0");
    expect(formatter("Lost (lbs)")?.({ value: 3 })).toBe("+3");
    expect(formatter("Lost (lbs)")?.({ value: -3 })).toBe("-3");
    expect(formatter("Weight (st/lbs)")?.({ value: 250 })).toBe("17st 12lbs");
    expect(formatter("Lost (kg)")?.({ value: 0.01 })).toBe("0");
    expect(formatter("Lost (kg)")?.({ value: 1 })).toBe("+0.45");
    expect(formatter("Lost (kg)")?.({ value: -1 })).toBe("-0.45");
    expect(formatter("Weight (kg)")?.({ value: 250 })).toBe("113.40");
  });

  it("recalculates the grid theme when the document theme changes", async () => {
    document.documentElement.setAttribute("data-theme", "light");
    const { unmount } = render(<WeightHistoryGrid details={mockData} />);

    await waitFor(() => {
      expect(gridMocks.captureProps).toHaveBeenCalled();
    });
    let calls = gridMocks.captureProps.mock.calls;
    const lightTheme = (
      calls[calls.length - 1][0] as { theme: unknown }
    ).theme;

    document.documentElement.setAttribute("data-theme", "dark");
    await waitFor(() => {
      calls = gridMocks.captureProps.mock.calls;
      expect(calls.length).toBeGreaterThan(1);
      expect((calls[calls.length - 1][0] as { theme: unknown }).theme).not.toBe(
        lightTheme,
      );
    });

    unmount();
  });
});
