import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { LoadingSpinner } from "../../../components/global/LoadingSpinner";
import { ErrorAlert } from "../../../components/global/ErrorAlert";

describe("LoadingSpinner", () => {
  it("announces the default message via role=status", () => {
    render(<LoadingSpinner />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading...");
  });

  it("uses a custom message and extra classes", () => {
    render(<LoadingSpinner message="Loading books..." className="text-primary" />);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Loading books...");
    expect(status).toHaveClass("spinner-border", "text-primary");
  });
});

describe("ErrorAlert", () => {
  it("renders children as an alert", () => {
    render(<ErrorAlert>Something failed</ErrorAlert>);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Something failed");
    expect(alert).toHaveClass("alert", "alert-danger");
  });

  it("appends extra classes", () => {
    render(<ErrorAlert className="mt-4">Oops</ErrorAlert>);
    expect(screen.getByRole("alert")).toHaveClass("mt-4");
  });
});
