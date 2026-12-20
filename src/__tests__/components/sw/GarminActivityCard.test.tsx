import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { GarminActivityCard } from "../../../components/sw/GarminActivityCard";
import type { GarminActivity } from "../../../interfaces/GarminActivity";

const createActivities = (count: number): GarminActivity[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `activity-${index + 1}`,
    date: "2026-01-01",
    type: "running",
    distance: 1,
    duration: 600,
    notes: `Activity ${index + 1}`,
  }));

describe("GarminActivityCard", () => {
  test("reveals activities in batches until the full history is visible", () => {
    render(<GarminActivityCard activities={createActivities(51)} />);

    expect(screen.getByText("Activity 10")).toBeInTheDocument();
    expect(screen.queryByText("Activity 11")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Showing 10 of 51 activities.",
    );

    fireEvent.click(screen.getByRole("button", { name: "Load more activities" }));
    expect(screen.getByText("Activity 11")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Showing 30 of 51 activities.",
    );

    fireEvent.click(screen.getByRole("button", { name: "Load more activities" }));
    expect(screen.getByText("Activity 50")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Showing 50 of 51 activities.",
    );

    fireEvent.click(screen.getByRole("button", { name: "Load more activities" }));
    expect(screen.getByText("Activity 51")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Showing 51 of 51 activities.",
    );
    expect(
      screen.queryByRole("button", { name: "Load more activities" }),
    ).not.toBeInTheDocument();
  });

  test("does not show the load-more control when all activities fit in the first batch", () => {
    render(<GarminActivityCard activities={createActivities(10)} />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Showing 10 of 10 activities.",
    );
    expect(
      screen.queryByRole("button", { name: "Load more activities" }),
    ).not.toBeInTheDocument();
  });
});
