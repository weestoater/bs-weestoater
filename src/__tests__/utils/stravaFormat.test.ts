import { describe, expect, it } from "vitest";
import {
  formatActivityDateTime,
  formatDistance,
  formatDuration,
  formatSpeed,
} from "../../utils/stravaFormat";

describe("Strava formatters", () => {
  it("formats distances in imperial and metric units", () => {
    expect(formatDistance(2, false)).toBe("2.0 mi");
    expect(formatDistance(2, true)).toBe("3.2 km");
    expect(formatDistance(null, false)).toBe("N/A");
  });

  it("formats speeds in imperial and metric units", () => {
    expect(formatSpeed(10, false)).toBe("10.0 mph");
    expect(formatSpeed(10, true)).toBe("16.1 km/h");
    expect(formatSpeed(null, true)).toBe("N/A");
  });

  it("formats durations with and without full hours", () => {
    expect(formatDuration(null)).toBe("N/A");
    expect(formatDuration(0)).toBe("0m");
    expect(formatDuration(60)).toBe("1h");
    expect(formatDuration(65)).toBe("1h 5m");
    expect(formatDuration(0.5)).toBe("1m");
  });

  it("formats activity times in UTC and preserves invalid input", () => {
    expect(formatActivityDateTime("2026-03-15T10:05:00Z")).toBe(
      "Sun, 15 Mar 2026 at 10:05",
    );
    expect(formatActivityDateTime("not a date")).toBe("not a date");
  });
});
