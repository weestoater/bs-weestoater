import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import {
  SkeletonCard,
  SkeletonGrid,
  SkeletonChart,
} from "../../components/global/SkeletonLoaders";

describe("SkeletonLoaders", () => {
  describe("SkeletonCard", () => {
    it("renders skeleton card with loading state", () => {
      const { container } = render(<SkeletonCard />);

      expect(screen.getByRole("status")).toHaveTextContent("Loading content...");
      expect(container.querySelector(".skeleton-card")).toHaveAttribute("aria-hidden", "true");
    });

    it("has correct CSS classes", () => {
      const { container } = render(<SkeletonCard />);

      expect(container.querySelector(".skeleton-card")).toBeInTheDocument();
      expect(container.querySelector(".skeleton-title")).toBeInTheDocument();
      expect(container.querySelectorAll(".skeleton-text")).toHaveLength(3);
    });
  });

  describe("SkeletonGrid", () => {
    it("renders skeleton grid with loading state", () => {
      const { container } = render(<SkeletonGrid />);

      expect(screen.getByRole("status")).toHaveTextContent("Loading table...");
      expect(container.querySelector(".skeleton-grid")).toHaveAttribute("aria-hidden", "true");
    });

    it("renders grid header and rows", () => {
      const { container } = render(<SkeletonGrid />);

      expect(
        container.querySelector(".skeleton-grid-header")
      ).toBeInTheDocument();
      expect(container.querySelectorAll(".skeleton-grid-row")).toHaveLength(5);
    });

    it("has correct CSS classes", () => {
      const { container } = render(<SkeletonGrid />);

      expect(container.querySelector(".skeleton-grid")).toBeInTheDocument();
    });
  });

  describe("SkeletonChart", () => {
    it("renders skeleton chart with loading state", () => {
      const { container } = render(<SkeletonChart />);

      expect(screen.getByRole("status")).toHaveTextContent("Loading chart...");
      expect(container.querySelector(".skeleton-chart")).toHaveAttribute("aria-hidden", "true");
    });

    it("renders chart title and body", () => {
      const { container } = render(<SkeletonChart />);

      expect(
        container.querySelector(".skeleton-chart-title")
      ).toBeInTheDocument();
      expect(
        container.querySelector(".skeleton-chart-body")
      ).toBeInTheDocument();
    });

    it("has correct CSS classes", () => {
      const { container } = render(<SkeletonChart />);

      expect(container.querySelector(".skeleton-chart")).toBeInTheDocument();
    });

    it("can render decorative shapes without duplicating an existing announcement", () => {
      const { container } = render(<SkeletonCard decorative />);

      expect(screen.queryByRole("status")).not.toBeInTheDocument();
      expect(container.querySelector(".skeleton-card")).toHaveAttribute("aria-hidden", "true");
    });
  });
});
