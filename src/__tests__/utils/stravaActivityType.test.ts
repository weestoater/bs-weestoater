import { describe, expect, it } from "vitest";
import {
  countActivityTypes,
  filterActivitiesByType,
  getActivityCategory,
} from "../../utils/stravaActivityType";

describe("Strava activity categories", () => {
  it("uses known categories and handles missing or unrecognized sport types", () => {
    expect(getActivityCategory("Ride")).toMatchObject({
      key: "BikeRide",
      label: "Bike",
    });
    expect(getActivityCategory(null).key).toBe("Other");
    expect(getActivityCategory("Yoga")).toMatchObject({
      key: "Yoga",
      label: "Yoga",
    });
  });

  it("counts normalized categories and sorts by frequency", () => {
    expect(
      countActivityTypes([
        { sportType: "Ride" },
        { sportType: "MountainBikeRide" },
        { sportType: "Run" },
        { sportType: "Yoga" },
      ]).map(([key, value]) => [key, value.count]),
    ).toEqual([
      ["BikeRide", 2],
      ["Run", 1],
      ["Yoga", 1],
    ]);
  });

  it("returns all activities for an empty selection and filters selected types", () => {
    const activities = [
      { sportType: "Ride", name: "ride" },
      { sportType: "Run", name: "run" },
      { sportType: null, name: "other" },
    ];

    expect(filterActivitiesByType(activities, [])).toBe(activities);
    expect(filterActivitiesByType(activities, ["BikeRide"])).toEqual([
      activities[0],
    ]);
    expect(filterActivitiesByType(activities, ["Other"])).toEqual([
      activities[2],
    ]);
  });
});
